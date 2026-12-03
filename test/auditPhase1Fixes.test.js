import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as manager from '../game/manager.js';
import * as helpers from '../game/helpers.js';
import * as gameService from '../game/services/gameService.js';
import * as roundService from '../game/services/roundService.js';
import * as battleService from '../game/services/battleService.js';
import * as timerService from '../game/services/timerService.js';
import { handleJoinGame, handleStartGame } from '../game/handlers/lobbyHandlers.js';
import { handleReconnectPlayer, handleJoinAsHostDisplay } from '../game/handlers/connectionHandlers.js';
import { handleSubmitAnswer } from '../game/handlers/gameplayHandlers.js';

describe('Phase 1 Audit Fixes', () => {
    let mockIo;

    beforeEach(() => {
        const activeGames = manager.getGames();
        Object.keys(activeGames).forEach(id => manager.deleteGame(id));

        mockIo = {
            to: vi.fn().mockReturnThis(),
            in: vi.fn().mockReturnThis(),
            emit: vi.fn(),
            disconnectSockets: vi.fn(),
            sockets: { sockets: new Map() }
        };
    });

    it('blocks duplicate join-game from a socket already bound to a player', () => {
        const game = {
            id: 'DUPJ',
            phase: 'lobby',
            players: [],
            playerActionCooldowns: new Map()
        };
        manager.addGame('DUPJ', game);

        const socket = { id: 'sock-1', data: {}, join: vi.fn(), emit: vi.fn() };
        handleJoinGame(mockIo, socket, { gameId: 'DUPJ', playerName: 'Alice', language: 'en' });
        expect(game.players).toHaveLength(1);

        handleJoinGame(mockIo, socket, { gameId: 'DUPJ', playerName: 'Bob', language: 'en' });
        expect(game.players).toHaveLength(1);
        expect(socket.emit).toHaveBeenCalledWith('error-message', expect.objectContaining({ key: 'alreadyInGame' }));
    });

    it('evicts stale previous sockets on player reconnect and host display attach', () => {
        const oldPlayerSocket = {
            id: 'old-p1-sock',
            data: { gameId: 'EVCT', playerId: 'p1' },
            leave: vi.fn(),
            emit: vi.fn()
        };
        const oldHostSocket = {
            id: 'old-host-sock',
            data: { gameId: 'EVCT', isHostDisplay: true },
            leave: vi.fn(),
            emit: vi.fn()
        };
        mockIo.sockets.sockets.set('old-p1-sock', oldPlayerSocket);
        mockIo.sockets.sockets.set('old-host-sock', oldHostSocket);

        const game = {
            id: 'EVCT',
            phase: 'lobby',
            hostDisplaySocketId: 'old-host-sock',
            hostToken: 'host-tok',
            players: [{ id: 'p1', name: 'Alice', token: 'tok-1', socketId: 'old-p1-sock', isHost: true }],
            playerReconnectionTimers: {},
            playerAwayTimers: {}
        };
        manager.addGame('EVCT', game);

        const newPlayerSocket = { id: 'new-p1-sock', data: {}, join: vi.fn(), emit: vi.fn() };
        handleReconnectPlayer(mockIo, newPlayerSocket, { gameId: 'EVCT', playerId: 'p1', playerToken: 'tok-1' });
        expect(oldPlayerSocket.leave).toHaveBeenCalledWith('EVCT');
        expect(oldPlayerSocket.data.playerId).toBeNull();
        expect(oldPlayerSocket.emit).toHaveBeenCalledWith('session-replaced', { gameId: 'EVCT' });
        expect(game.players[0].socketId).toBe('new-p1-sock');

        const newHostSocket = { id: 'new-host-sock', data: {}, join: vi.fn(), emit: vi.fn() };
        handleJoinAsHostDisplay(mockIo, newHostSocket, { gameId: 'EVCT', hostToken: 'host-tok' });
        expect(oldHostSocket.leave).toHaveBeenCalledWith('EVCT');
        expect(oldHostSocket.data.isHostDisplay).toBe(false);
        expect(game.hostDisplaySocketId).toBe('new-host-sock');
    });

    it('keeps lobby inactivity timeout armed when handleStartGame fails canStart check', () => {
        const fakeTimer = setTimeout(() => {}, 60000);
        const game = {
            id: 'NSTR',
            phase: 'lobby',
            theme: 'Robots',
            geminiApiErrorCount: 0,
            inactivityTimeoutId: fakeTimer,
            players: [{ id: 'p1', name: 'Alice', socketId: 's1', isHost: true }] // < 3 players
        };
        manager.addGame('NSTR', game);

        handleStartGame(mockIo, { id: 's1', data: { gameId: 'NSTR', playerId: 'p1' } }, { gameId: 'NSTR' });
        expect(game.phase).toBe('lobby');
        expect(game.inactivityTimeoutId).toBe(fakeTimer);
        clearTimeout(fakeTimer);
    });

    it('preserves sillyMode, is18PlusMode, and slowpokeMode on resetGameForRestart and caps histories at 250', () => {
        const game = {
            id: 'PRSV',
            theme: 'Robots',
            sillyMode: true,
            is18PlusMode: true,
            slowpokeMode: true,
            usedQuestions: Array.from({ length: 300 }, (_, i) => `Q-${i}`),
            usedBattlePrompts: Array.from({ length: 300 }, (_, i) => `B-${i}`),
            players: [{ id: 'p1', name: 'Alice', socketId: 's1', score: 500, isHost: true, hasUsedTimeBoost: true }]
        };

        gameService.resetGameForRestart(game);

        expect(game.sillyMode).toBe(true);
        expect(game.is18PlusMode).toBe(true);
        expect(game.slowpokeMode).toBe(true);
        expect(game.usedQuestions).toHaveLength(250);
        expect(game.usedQuestions[0]).toBe('Q-50');
        expect(game.usedBattlePrompts).toHaveLength(250);
    });

    it('broadcasts frozen pausedRemainingMs seconds instead of 0 while paused', () => {
        const game = {
            id: 'PAUS',
            phase: 'question',
            isPaused: true,
            pausedRemainingMs: 42300,
            phaseEndTime: null,
            players: [{ id: 'p1', name: 'Alice', socketId: 's1', score: 0 }]
        };
        const sanitized = helpers.getSanitizedGameState(game);
        expect(sanitized.phaseTimer).toBe(42);
    });

    it('enforces MIN_ANSWER_WORDS lexical check inside handleSubmitAnswer', () => {
        const game = {
            id: 'LEXW',
            phase: 'question',
            players: [{ id: 'p1', name: 'Alice', socketId: 's1' }],
            playerAnswers: {
                p1: { questions: [{ id: 'q1', text: 'Question?', answer: '' }], submittedAll: false }
            }
        };
        manager.addGame('LEXW', game);

        const socket = { id: 's1', data: { gameId: 'LEXW', playerId: 'p1' }, emit: vi.fn() };
        handleSubmitAnswer(mockIo, socket, {
            gameId: 'LEXW',
            playerId: 'p1',
            questionId: 'q1',
            answer: 'hi ! ? . ,'
        });
        expect(game.playerAnswers.p1.questions[0].answer).toBe('');
        expect(socket.emit).toHaveBeenCalledWith('error-message', expect.objectContaining({ key: 'validationFailed' }));
    });

    it('matches selected fallback theme across Rounds 1 and 2 and deduplicates reserve questions', async () => {
        const chosenTheme = 'If Historical Figures Had Modern Jobs';
        const r1 = roundService.getFallbackRoundData('en', [], chosenTheme);
        expect(r1.theme).toBe(chosenTheme);

        const r2 = roundService.getFallbackRoundData('en', ['Some Other Theme'], chosenTheme);
        expect(r2.theme).toBe(chosenTheme);

        const game = {
            id: 'RSVD',
            language: 'en',
            theme: chosenTheme,
            currentRound: 0,
            geminiApiErrorCount: 3,
            players: [
                { id: 'p1', name: 'Alice', socketId: 's1', score: 0 },
                { id: 'p2', name: 'Bob', socketId: 's2', score: 0 },
                { id: 'p3', name: 'Charlie', socketId: 's3', score: 0 }
            ],
            usedQuestions: [],
            usedBattlePrompts: [],
            usedFallbackThemes: [],
            battleHistory: [],
            answerHistory: []
        };
        manager.addGame('RSVD', game);

        await roundService.startNextRound(mockIo, game);
        timerService.clearPhaseTimer(game);

        // Chosen theme stays active for Round 2 and isn't blacklisted during Round 1
        expect(game.usedFallbackThemes).not.toContain(chosenTheme);
        // Reserve questions were tracked in usedQuestions so no duplicates exist across players
        const allMainAndReserves = [
            ...Object.values(game.playerAnswers).flatMap(pa => pa.questions.map(q => q.text)),
            ...Object.values(game.reserveQuestions).map(list => list[0])
        ];
        expect(new Set(allMainAndReserves).size).toBe(allMainAndReserves.length);
    });

    it('keeps valid prefetched Round 3 final prompts and tops up delta when numBattles grows', async () => {
        const game = {
            id: 'R3TP',
            language: 'en',
            currentRound: 3,
            phase: 'question',
            gameInstanceId: 1,
            players: [
                { id: 'p1', name: 'Alice', socketId: 's1' },
                { id: 'p2', name: 'Bob', socketId: 's2' },
                { id: 'p3', name: 'Charlie', socketId: 's3' }
            ],
            playerAnswers: {
                p1: { questions: [{ id: 'q1', text: 'Q1', answer: 'giant penguins dance all night' }], submittedAll: true },
                p2: { questions: [{ id: 'q2', text: 'Q2', answer: 'magic toasters rule the galaxy' }], submittedAll: true },
                p3: { questions: [{ id: 'q3', text: 'Q3', answer: 'sleepy raccoons steal shiny spoons' }], submittedAll: true }
            },
            finalRoundMode: 'movie',
            prefetchedFinalRoundMode: 'movie',
            prefetchedFinalRoundPrompts: [
                { genre: 'AI Custom Sci-Fi', premise: 'A bespoke AI prompt that must be preserved.' }
            ]
        };
        manager.addGame('R3TP', game);

        await battleService.prepareBattlePhase(mockIo, game);
        timerService.clearPhaseTimer(game);

        expect(game.battleSchedule).toHaveLength(3);
        expect(game.battleSchedule.some(b => b.genre === 'AI Custom Sci-Fi')).toBe(true);
    });
});
