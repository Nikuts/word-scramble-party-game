// game/handlers/lobbyHandlers.js
import { generateThemes } from '../../geminiService.js';
import * as manager from '../manager.js';
import * as roundService from '../services/roundService.js';
import * as helpers from '../helpers.js';
import { FALLBACK_CONTENT } from '../fallback/index.js';
import {
    MIN_PLAYERS,
    MAX_PLAYERS,
    SOUNDS_ON_HOST_ONLY,
    AVATARS
} from '../../shared/config.js';

function normalizePlayerName(name) {
    return String(name || '').normalize('NFC').replace(/\s+/g, ' ').trim();
}

export async function generateInitialThemes(io, game) {
    const reqId = (game.themeRequestSeq = (game.themeRequestSeq || 0) + 1);
    game.isGeneratingThemes = true;
    helpers.broadcastGameState(io, game.id);

    const usedThemesSet = new Set([
        ...(game.usedFallbackThemes || []),
        ...(game.usedThemesHistory || []),
        ...(game.preGeneratedThemes?.en || []),
        ...(game.preGeneratedThemes?.uk || []),
        ...(game.preGeneratedThemes?.ua || [])
    ]);
    const pickFallbackThemes = (packs) => {
        const allThemes = (packs || []).map(p => p.theme);
        const unseen = allThemes.filter(t => !usedThemesSet.has(t));
        const pool = unseen.length >= 3 ? unseen : allThemes;
        return helpers.shuffleArray([...pool]).slice(0, 3);
    };

    const fallbackThemes = {
        en: pickFallbackThemes(FALLBACK_CONTENT.en),
        uk: pickFallbackThemes(FALLBACK_CONTENT.uk || FALLBACK_CONTENT.ua),
        ua: pickFallbackThemes(FALLBACK_CONTENT.ua || FALLBACK_CONTENT.uk)
    };
    
    const isStillCurrent = () => (
        manager.getGame(game.id) === game &&
        game.phase === 'lobby' &&
        game.themeRequestSeq === reqId
    );

    try {
        let generatedThemes = null;
        if (game.geminiApiErrorCount < 3) {
            generatedThemes = await generateThemes(game.is18PlusMode, game.sillyMode, Array.from(usedThemesSet), game.language);
            if (!isStillCurrent()) return;
            if (generatedThemes) {
                game.geminiApiErrorCount = 0;
            }
        }
        
        if (!isStillCurrent()) return;
        game.preGeneratedThemes = generatedThemes
            ? { ...fallbackThemes, ...generatedThemes }
            : fallbackThemes;
        if (!generatedThemes) {
            game.geminiApiErrorCount++;
        }
    } catch (e) {
        if (!isStillCurrent()) return;
        console.error("Error generating initial themes:", e);
        game.preGeneratedThemes = fallbackThemes;
        game.geminiApiErrorCount++;
    } finally {
        if (isStillCurrent()) {
            game.isGeneratingThemes = false;
            helpers.broadcastGameState(io, game.id);
        }
    }
}

const LOBBY_INACTIVITY_TIMEOUT_MS = 1 * 60 * 60 * 1000; // 1 hour

export function armLobbyInactivityTimeout(io, game) {
    if (!game) return;
    if (game.inactivityTimeoutId) {
        clearTimeout(game.inactivityTimeoutId);
        game.inactivityTimeoutId = null;
    }
    const gameId = game.id;
    game.inactivityTimeoutId = setTimeout(() => {
        const gameToCheck = manager.getGame(gameId);
        if (gameToCheck === game && gameToCheck.phase === 'lobby') {
            io?.to?.(gameId)?.emit?.('error-message', {
                key: 'gameClosedInactivity',
                defaultText: 'Game was closed due to inactivity.',
                fatal: true
            });
            manager.deleteGame(gameId);
            io?.in?.(gameId)?.disconnectSockets?.(true);
        }
    }, LOBBY_INACTIVITY_TIMEOUT_MS);
}

export async function handleCreateGame(io, socket, { language, tvMode = false, musicMuted = false }) {
    const capacity = manager.checkServerCapacity();
    if (!capacity.allowed) {
        return socket.emit('error-message', {
            key: 'serverBusy',
            defaultText: "Server is currently at maximum capacity. Please try again in a few moments.",
            fatal: false
        });
    }

    let gameId = helpers.generateGameId();
    let attempts = 0;
    while (manager.getGame(gameId) && attempts < 50) {
        gameId = helpers.generateGameId();
        attempts++;
    }
    if (manager.getGame(gameId)) {
        return socket.emit('error-message', {
            key: 'serverBusy',
            defaultText: "Unable to allocate a room code. Please try again in a moment.",
            fatal: false
        });
    }

    const serverIP = helpers.getLocalIpAddress();
    
    const game = {
        id: gameId,
        serverIP: serverIP,
        hostDisplaySocketId: socket.id,
        hostToken: helpers.generatePlayerToken(),
        language: language,
        players: [],
        phase: 'lobby',
        isPaused: false, // For pausing the timer when all players disconnect
        currentRound: 0,
        currentVotingBattleIndex: 0,
        phaseTimerId: null,
        hostReassignmentTimerId: null,
        playerReconnectionTimers: {},
        playerAwayTimers: {},
        inactivityTimeoutId: null, // For lobby cleanup
        playerActionCooldowns: new Map(),
        theme: '',
        colorTheme: 'arcade',
        sillyMode: false,
        is18PlusMode: false,
        slowpokeMode: false,
        tvMode: Boolean(tvMode),
        musicMuted: Boolean(musicMuted),
        soundsOnHostOnly: SOUNDS_ON_HOST_ONLY,
        isGeneratingThemes: false,
        answerHistory: [],
        battleHistory: [],
        playerSeenChunks: {}, // Tracks which chunks have been shown to which players
        geminiApiErrorCount: 0,
        gameInstanceId: 1,
        usedFallbackThemes: [],
        usedThemesHistory: [],
        usedQuestions: [],
        usedBattlePrompts: [],
        usedFinalPrompts: [],
        partialAnswers: {}, // To store partial answers from clients
        preGeneratedFallbackWords: [],
        playerAnswers: {},
        preGeneratedThemes: { en: [], uk: [] },
        finalePoster: null,
        finalePosterImage: null,
        lastFallbackPosterArtByMode: {},
        matchRoast: null,
        finaleTtsAudio: null,
        finaleBonusPromise: null,
        finaleBonusStartedForInstance: null,
        finaleSpotlightDuration: null,
    };
    manager.addGame(gameId, game);
    socket.join(gameId);
    helpers.bindSocketToGame(socket, gameId, { isHostDisplay: true });
    socket.emit('game-created', { gameId, hostToken: game.hostToken });
    
    armLobbyInactivityTimeout(io, game);

    await generateInitialThemes(io, game);
}

export function handleJoinGame(io, socket, { gameId, playerName, language, avatar }) {
    if (socket.data?.playerId && socket.data?.gameId) {
        const existingGame = manager.getGame(socket.data.gameId);
        const existingPlayer = existingGame?.players?.find(
            p => p.id === socket.data.playerId && (!socket.id || p.socketId === socket.id)
        );
        if (existingPlayer) {
            return socket.emit('error-message', {
                key: 'alreadyInGame',
                defaultText: "You have already joined a game.",
                fatal: false
            });
        }
    }

    const game = manager.getGame(gameId);
    if (!game) return socket.emit('error-message', { key: 'gameNotFound', defaultText: "Game not found.", fatal: false });
    if (game.phase !== 'lobby') return socket.emit('error-message', { key: 'gameAlreadyStarted', defaultText: "Game has already started.", fatal: false });
    if (socket.id && game.players.some(p => p.socketId === socket.id)) {
        return socket.emit('error-message', {
            key: 'alreadyInGame',
            defaultText: "You have already joined this game.",
            fatal: false
        });
    }
    if (game.players.length >= MAX_PLAYERS) return socket.emit('error-message', { key: 'lobbyFull', defaultText: "Lobby is full.", fatal: false });

    const normalizedPlayerName = normalizePlayerName(playerName);
    if (!normalizedPlayerName) {
        return socket.emit('error-message', { key: 'invalidName', defaultText: "Please enter a valid name.", fatal: false });
    }

    const takenNames = game.players.map(p => normalizePlayerName(p.name).toLowerCase());
    const takenAvatars = game.players.map(p => p.avatar);
    const errorContext = { takenAvatars };

    if (takenNames.includes(normalizedPlayerName.toLowerCase())) {
        return socket.emit('error-message', { key: 'nameTaken', defaultText: "This name is already taken.", context: errorContext, fatal: false });
    }

    let assignedAvatar = avatar;
    if (!assignedAvatar || !AVATARS.includes(assignedAvatar) || takenAvatars.includes(assignedAvatar)) {
        // Auto-assign the first unselected avatar from AVATARS
        assignedAvatar = AVATARS.find(a => !takenAvatars.includes(a)) || AVATARS[0];
    }

    const player = {
        id: helpers.generatePlayerId(),
        token: helpers.generatePlayerToken(),
        name: normalizedPlayerName,
        avatar: assignedAvatar,
        socketId: socket.id,
        score: 0,
        isHost: game.players.length === 0,
    };

    game.players.push(player);
    socket.join(gameId);
    helpers.bindSocketToGame(socket, gameId, { playerId: player.id });
    
    socket.emit('player-joined', {
        playerId: player.id,
        playerToken: player.token,
        gameId: game.id,
        isHost: player.isHost,
        initialGameState: helpers.getSanitizedGameState(game, { role: 'player', playerId: player.id })
    });
    
    helpers.broadcastGameState(io, gameId);
}

export function handleChangeAvatar(io, socket, { gameId, avatar }) {
    const game = manager.getGame(gameId);
    if (!game || game.phase !== 'lobby') return;
    const player = helpers.getAuthenticatedPlayer(game, socket);
    if (!player) return;

    const takenAvatars = game.players.filter(p => p.id !== player.id).map(p => p.avatar);
    if (takenAvatars.includes(avatar)) {
        return socket.emit('error-message', { key: 'avatarTaken', defaultText: "This avatar is already taken.", context: { takenAvatars }, fatal: false });
    }

    player.avatar = avatar;
    helpers.broadcastGameState(io, gameId);
    socket.emit('avatar-changed', { avatar: player.avatar });
}

export function handleChangeName(io, socket, { gameId, newName }) {
    const game = manager.getGame(gameId);
    if (!game || game.phase !== 'lobby') return;
    const player = helpers.getAuthenticatedPlayer(game, socket);
    if (!player) return;

    const trimmedName = normalizePlayerName(newName);
    if (!trimmedName) return;

    const takenNames = game.players.filter(p => p.id !== player.id).map(p => normalizePlayerName(p.name).toLowerCase());
    if (takenNames.includes(trimmedName.toLowerCase())) {
        return socket.emit('error-message', { key: 'nameTaken', defaultText: "This name is already taken.", fatal: false });
    }

    player.name = trimmedName;
    helpers.broadcastGameState(io, gameId);
    socket.emit('name-changed', { name: player.name });
}

export function handleSetTheme(io, socket, { gameId, theme }) {
    const game = manager.getGame(gameId);
    if (game?.phase === 'lobby' && helpers.isHostOrHostDisplay(game, socket)) {
        game.theme = theme;
        helpers.broadcastGameState(io, gameId);
    }
}

export function handleSetColorTheme(io, socket, { gameId, theme }) {
    const game = manager.getGame(gameId);
    if (game?.phase === 'lobby' && helpers.isHostOrHostDisplay(game, socket)) {
        game.colorTheme = theme;
        helpers.broadcastGameState(io, gameId);
    }
}

export async function handleSetSillyMode(io, socket, { gameId, sillyMode }) {
    const game = manager.getGame(gameId);
    if (game?.phase === 'lobby' && helpers.isHostOrHostDisplay(game, socket)) {
        const modeChanged = game.sillyMode !== sillyMode;
        game.sillyMode = sillyMode;
        
        if (modeChanged) {
            game.theme = '';
            await generateInitialThemes(io, game);
        } else {
            helpers.broadcastGameState(io, gameId);
        }
    }
}

export async function handleReloadThemes(io, socket, { gameId }) {
    const game = manager.getGame(gameId);
    if (game?.phase === 'lobby' && !game.isGeneratingThemes && helpers.isHostOrHostDisplay(game, socket)) {
        const now = Date.now();
        const lastReload = game.playerActionCooldowns.get('reload-themes') || 0;
        if (now - lastReload < 1500) return; // 1.5s cooldown to prevent API hammering
        game.playerActionCooldowns.set('reload-themes', now);
        game.theme = '';
        await generateInitialThemes(io, game);
    }
}

export function handleSetSlowpokeMode(io, socket, { gameId, slowpokeMode }) {
    const game = manager.getGame(gameId);
    if (game?.phase === 'lobby' && helpers.isHostOrHostDisplay(game, socket)) {
        game.slowpokeMode = slowpokeMode;
        helpers.broadcastGameState(io, gameId);
    }
}

export function handleSetTvMode(io, socket, { gameId, tvMode }) {
    const game = manager.getGame(gameId);
    if (game && helpers.isHostOrHostDisplay(game, socket)) {
        game.tvMode = Boolean(tvMode);
        helpers.broadcastGameState(io, gameId);
    }
}

export function handleSetMusicMuted(io, socket, { gameId, musicMuted }) {
    const game = manager.getGame(gameId);
    if (game && helpers.isHostOrHostDisplay(game, socket)) {
        game.musicMuted = Boolean(musicMuted);
        helpers.broadcastGameState(io, gameId);
    }
}

export async function handleSet18PlusMode(io, socket, { gameId, is18PlusMode }) {
    const game = manager.getGame(gameId);
    if (game?.phase === 'lobby' && helpers.isHostOrHostDisplay(game, socket)) {
        const modeChanged = game.is18PlusMode !== is18PlusMode;
        game.is18PlusMode = is18PlusMode;
        
        if (modeChanged) {
            game.theme = '';
            await generateInitialThemes(io, game);
        } else {
             helpers.broadcastGameState(io, gameId);
        }
    }
}

export function handleStartGame(io, socket, { gameId }) {
    const game = manager.getGame(gameId);
    if (!game || game.phase !== 'lobby' || !helpers.isHostOrHostDisplay(game, socket)) return;

    const connectedPlayers = game.players.filter(p => p.socketId).length;
    const canStart = connectedPlayers >= MIN_PLAYERS && connectedPlayers <= MAX_PLAYERS && (game.theme || game.geminiApiErrorCount >= 3);
    if (!canStart) return;

    if (game.inactivityTimeoutId) {
        clearTimeout(game.inactivityTimeoutId);
        game.inactivityTimeoutId = null;
    }

    roundService.startNextRound(io, game);
}

export function handleSendLobbyEmoji(io, socket, { gameId, emoji, reaction }) {
    const game = manager.getGame(gameId);
    if (!game) return;
    const player = game.players.find(p => p.socketId === socket.id);
    if (!player) return;

    const COOLDOWN_MS = 350;
    const cooldownKey = `emoji-${player.id}`;
    const now = Date.now();
    const lastSent = game.playerActionCooldowns.get(cooldownKey) || 0;

    if (now - lastSent >= COOLDOWN_MS) {
        game.playerActionCooldowns.set(cooldownKey, now);
        if (game.phase === 'battle_result_reveal') {
            const activeBattle = game.battleSchedule?.[game.currentVotingBattleIndex];
            if (activeBattle) {
                if (!activeBattle.revealReactions) activeBattle.revealReactions = {};
                activeBattle.revealReactions[player.id] = (activeBattle.revealReactions[player.id] || 0) + 1;
            }
        }
        if (game.hostDisplaySocketId) {
            io.to(game.hostDisplaySocketId).emit('lobby-emoji-sent', {
                avatar: player.avatar,
                emoji: emoji || null,
                ...(reaction ? { reaction } : {}),
                playerName: player.name
            });
        }
    }
}
