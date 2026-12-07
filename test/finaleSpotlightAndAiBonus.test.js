import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockInteractionsCreate = vi.fn();

vi.mock('@google/genai', () => {
    return {
        GoogleGenAI: vi.fn().mockImplementation(function GoogleGenAIMock(opts = {}) {
            this.apiVersion = opts.apiVersion || 'v1';
            this.interactions = {
                create: async (params, reqOpts) => mockInteractionsCreate(params, reqOpts, this.apiVersion)
            };
        })
    };
});

import {
    sanitizePosterSvgScene,
    sanitizeHexColor,
    getFallbackPosterSvgScene
} from '../shared/posterUtils.js';
import {
    selectFinalePosterHighlight,
    startFinaleBonusGeneration
} from '../game/services/finaleHighlightService.js';
import {
    finishMatchAndStartSpotlightOrResults,
    resetGameForRestart
} from '../game/services/gameService.js';
import { handleSkipFinaleSpotlight } from '../game/handlers/gameplayHandlers.js';
import { getSanitizedGameState } from '../game/helpers.js';
import * as manager from '../game/manager.js';

function createSampleWavBuffer(durationSec = 6) {
    const sampleRate = 24000;
    const numChannels = 1;
    const bitsPerSample = 16;
    const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
    const dataSize = byteRate * durationSec;
    const buf = Buffer.alloc(44 + dataSize);
    buf.write('RIFF', 0, 'ascii');
    buf.writeUInt32LE(36 + dataSize, 4);
    buf.write('WAVE', 8, 'ascii');
    buf.write('fmt ', 12, 'ascii');
    buf.writeUInt32LE(16, 16);
    buf.writeUInt16LE(1, 20);
    buf.writeUInt16LE(numChannels, 22);
    buf.writeUInt32LE(sampleRate, 24);
    buf.writeUInt32LE(byteRate, 28);
    buf.writeUInt16LE(2, 32);
    buf.writeUInt16LE(bitsPerSample, 34);
    buf.write('data', 36, 'ascii');
    buf.writeUInt32LE(dataSize, 40);
    return buf;
}

describe('Finale Spotlight, SVG Sanitizer, Tie-Breaker & Post-Game AI Services', () => {
    const origEnv = {
        GEMINI_API_KEY: process.env.GEMINI_API_KEY,
        DISABLE_GEMINI_AI: process.env.DISABLE_GEMINI_AI,
        ENABLE_AI_ROAST: process.env.ENABLE_AI_ROAST,
        ENABLE_AI_POSTER: process.env.ENABLE_AI_POSTER,
        ENABLE_AI_TTS: process.env.ENABLE_AI_TTS
    };

    let geminiService;

    beforeEach(async () => {
        vi.resetModules();
        mockInteractionsCreate.mockReset();
        process.env.GEMINI_API_KEY = 'test-mock-key';
        delete process.env.DISABLE_GEMINI_AI;
        delete process.env.ENABLE_AI_ROAST;
        delete process.env.ENABLE_AI_POSTER;
        delete process.env.ENABLE_AI_TTS;
        geminiService = await import('../geminiService.js');
        geminiService.clearModelCooldownsForTest();
        Object.keys(manager.getGames()).forEach(id => manager.deleteGame(id));
    });

    afterEach(() => {
        Object.entries(origEnv).forEach(([k, v]) => {
            if (v === undefined) delete process.env[k];
            else process.env[k] = v;
        });
        Object.keys(manager.getGames()).forEach(id => manager.deleteGame(id));
    });

    describe('SVG Scene Sanitizer & Palette Helpers (shared/posterUtils.js)', () => {
        it('strips scripts, event handlers, foreignObject, image/use, text, and external URLs while keeping valid neon geometry & url(#id)', () => {
            const dirtySvg = `
                <svg viewBox="0 0 320 190">
                    <defs><linearGradient id="g1"><stop offset="0%" stop-color="#ff00a8"/></linearGradient></defs>
                    <script>alert(1)</script>
                    <foreignObject><div>xss</div></foreignObject>
                    <image href="https://evil.example/a.png"/>
                    <use href="#bad"/>
                    <text x="10" y="20">HACK</text>
                    <rect width="320" height="190" fill="url(#g1)" onclick="alert(2)"/>
                    <circle cx="160" cy="95" r="40" fill="url(https://evil.example/x)" stroke="#00cffd"/>
                </svg>
            `;
            const sanitized = sanitizePosterSvgScene(dirtySvg, 'movie');
            expect(sanitized).not.toContain('<script');
            expect(sanitized).not.toContain('alert(');
            expect(sanitized).not.toContain('foreignObject');
            expect(sanitized).not.toContain('<image');
            expect(sanitized).not.toContain('<use');
            expect(sanitized).not.toContain('<text');
            expect(sanitized).not.toContain('onclick');
            expect(sanitized).not.toContain('https://');
            expect(sanitized).toContain('fill="url(#g1)"');
            expect(sanitized).toContain('<circle');
        });

        it('falls back to deterministic mode SVG geometry when sanitized result has < 2 primitives or invalid input', () => {
            const productFallback = getFallbackPosterSvgScene('product');
            expect(sanitizePosterSvgScene('<script>evil()</script>', 'product')).toBe(productFallback);
            expect(sanitizePosterSvgScene('', 'product')).toBe(productFallback);
            expect(sanitizeHexColor('#abc', '#000000')).toBe('#AABBCC');
            expect(sanitizeHexColor('javascript:alert(1)', '#FF00A8')).toBe('#FF00A8');
        });
    });

    describe('Best Round 3 Pitch Tie-Breaker Cascade (selectFinalePosterHighlight)', () => {
        const players = [
            { id: 'p1', name: 'Alice', avatar: '🦊', score: 9000 },
            { id: 'p2', name: 'Bob', avatar: '🐸', score: 3000 },
            { id: 'p3', name: 'Charlie', avatar: '🤖', score: 4500 },
            { id: 'p4', name: 'Diana', avatar: '🧙', score: 3100 }
        ];

        it('applies voted win > pointsAwarded > voteShare/rawVotes > 2-part completeness > fair RNG tie-break', () => {
            // Case 1: Voted win beats higher-point auto-win
            const game1 = {
                id: 'TB01',
                finalRoundMode: 'movie',
                players,
                battleHistory: [
                    {
                        id: 'b-3-0',
                        finaleMode: 'movie',
                        genre: 'Sci-Fi',
                        premise: 'Auto win battle',
                        competitors: ['p1', 'p2'],
                        answers: {
                            p1: { title: 'Auto Title', tagline: 'Auto tag' },
                            p2: { title: '::TIMEOUT::', tagline: '' }
                        },
                        votes: {},
                        winnerId: 'p1',
                        pointsAwarded: { p1: 5000, p2: 0 },
                        scoreBreakdown: { p1: { votes: 0, winBonus: 800 }, p2: { votes: 0, winBonus: 0 } }
                    },
                    {
                        id: 'b-3-1',
                        finaleMode: 'movie',
                        genre: 'Comedy',
                        premise: 'Real voted battle',
                        competitors: ['p3', 'p4'],
                        answers: {
                            p3: { title: 'Voted Masterpiece', tagline: 'Crowd loved it' },
                            p4: { title: 'Runner Up', tagline: 'Good try' }
                        },
                        votes: { p1: 'p3', p2: 'p3' },
                        winnerId: 'p3',
                        pointsAwarded: { p3: 4800, p4: 0 },
                        scoreBreakdown: { p3: { votes: 2, winBonus: 800 }, p4: { votes: 0, winBonus: 0 } }
                    }
                ]
            };
            const pick1 = selectFinalePosterHighlight(game1);
            expect(pick1.creatorId).toBe('p3');
            expect(pick1.title).toBe('Voted Masterpiece');

            // Case 2: Equal points & equal voteShare, raw votes + 2-part completeness break tie, then RNG breaks exact tie
            const game2 = {
                id: 'TB02',
                finalRoundMode: 'product',
                players,
                battleHistory: [
                    {
                        id: 'b-3-0',
                        finaleMode: 'product',
                        genre: 'Tech',
                        premise: 'Prompt A',
                        competitors: ['p1', 'p2'],
                        answers: {
                            p1: { title: 'Half Pitch', tagline: '' },
                            p2: { title: 'Loser', tagline: 'Nope' }
                        },
                        votes: { p3: 'p1', p4: 'p1' },
                        winnerId: 'p1',
                        pointsAwarded: { p1: 4800, p2: 0 },
                        scoreBreakdown: { p1: { votes: 2, winBonus: 800 }, p2: { votes: 0, winBonus: 0 } }
                    },
                    {
                        id: 'b-3-1',
                        finaleMode: 'product',
                        genre: 'Kitchen',
                        premise: 'Prompt B',
                        competitors: ['p3', 'p4'],
                        answers: {
                            p3: { title: 'Full Two-Part Hit', tagline: 'Best tagline ever' },
                            p4: { title: 'Other', tagline: 'Nope' }
                        },
                        votes: { p1: 'p3', p2: 'p3' },
                        winnerId: 'p3',
                        pointsAwarded: { p3: 4800, p4: 0 },
                        scoreBreakdown: { p3: { votes: 2, winBonus: 800 }, p4: { votes: 0, winBonus: 0 } }
                    }
                ]
            };
            expect(selectFinalePosterHighlight(game2).creatorId).toBe('p3');

            // Make p1 complete too -> exact tie between p1 and p3, broken cleanly by RNG
            game2.battleHistory[0].answers.p1.tagline = 'Full tagline now';
            expect(selectFinalePosterHighlight(game2, () => 0.0).creatorId).toBe('p1');
            expect(selectFinalePosterHighlight(game2, () => 0.99).creatorId).toBe('p3');
        });
    });

    describe('Post-Game AI Generation (Poster + Roast + Option A TTS on v1beta)', () => {
        it('generateFinalePosterArt sanitizes AI SVG output and extracts Option A ttsScript', async () => {
            mockInteractionsCreate.mockResolvedValueOnce({
                output_text: JSON.stringify({
                    svgScene: '<script>x()</script><rect width="320" height="190" fill="#090814"/><circle cx="160" cy="95" r="50" fill="#ff00a8"/>',
                    stamp: 'CERTIFIED HIT',
                    critic: '5/5 Stars!',
                    accent: '#00cffd',
                    secondary: '#ff00a8',
                    ttsScript: 'This summer... Allen Wrench of Destiny!'
                })
            });

            const poster = await geminiService.generateFinalePosterArt({
                finaleMode: 'movie',
                genre: 'Action',
                premise: 'Vikings in IKEA',
                title: 'Allen Wrench of Destiny',
                tagline: 'Zero survivors.'
            }, { theme: 'Vikings at IKEA', language: 'en' });

            expect(poster.svgScene).not.toContain('<script');
            expect(poster.svgScene).toContain('<circle');
            expect(poster.accent).toBe('#00CFFD');
            expect(poster.ttsScript).toBe('This summer... Allen Wrench of Destiny!');
        });

        it('generateFinaleTtsAudio uses v1beta, falls back from flash-tts to flash-lite-tts on 429, and computes WAV duration', async () => {
            const wavBuf = createSampleWavBuffer(7);
            mockInteractionsCreate
                .mockRejectedValueOnce(new Error('429 RESOURCE_EXHAUSTED'))
                .mockResolvedValueOnce({
                    output_audio: {
                        data: wavBuf.toString('base64'),
                        mime_type: 'audio/wav'
                    }
                });

            const res = await geminiService.generateFinaleTtsAudio('This summer... Pizza Wars!', {
                finaleMode: 'movie',
                language: 'en'
            });

            expect(mockInteractionsCreate).toHaveBeenCalledTimes(2);
            expect(mockInteractionsCreate.mock.calls[0][2]).toBe('v1beta');
            expect(mockInteractionsCreate.mock.calls[0][0].model).toBe('gemini-3.8-flash-tts');
            expect(mockInteractionsCreate.mock.calls[0][0].generation_config).toEqual({
                speech_config: [{ voice: 'Algenib' }]
            });
            expect(mockInteractionsCreate.mock.calls[1][0].model).toBe('gemini-3.8-flash-lite-tts');
            expect(res.model).toBe('gemini-3.8-flash-lite-tts');
            expect(res.voice).toBe('Algenib');
            expect(res.durationSec).toBe(7);
            expect(Buffer.isBuffer(res.buffer)).toBe(true);
        });
    });

    describe('Spotlight Phase Lifecycle, Privacy Filtering, Skip Auth & Error Isolation', () => {
        function createMatchGame(id = 'SP01') {
            const game = {
                id,
                language: 'en',
                phase: 'battle_result_reveal',
                currentRound: 3,
                finalRoundMode: 'movie',
                hostDisplaySocketId: 'sock-tv',
                geminiApiErrorCount: 0,
                gameInstanceId: 1,
                players: [
                    { id: 'p1', name: 'Alice', avatar: '🦊', socketId: 'sock-p1', isHost: true, score: 2200 },
                    { id: 'p2', name: 'Bob', avatar: '🐸', socketId: 'sock-p2', isHost: false, score: 3100 },
                    { id: 'p3', name: 'Charlie', avatar: '🤖', socketId: 'sock-p3', isHost: false, score: 1500 }
                ],
                battleSchedule: [
                    {
                        id: 'b-3-0',
                        finaleMode: 'movie',
                        genre: 'Sci-Fi',
                        premise: 'Two grandmas race',
                        competitors: ['p1', 'p2'],
                        answers: {
                            p1: { title: 'Turbo Granny', tagline: 'No speed limits' },
                            p2: { title: 'Time Bingo', tagline: 'Hot cheese' }
                        },
                        votes: { p3: 'p1' },
                        winnerId: 'p1',
                        pointsAwarded: { p1: 4800, p2: 0 },
                        scoreBreakdown: { p1: { votes: 1, winBonus: 800 }, p2: { votes: 0, winBonus: 0 } }
                    }
                ],
                battleHistory: []
            };
            manager.addGame(id, game);
            return game;
        }

        it('enters finale_spotlight when poster/roast exist, enforces per-viewer privacy, and allows Host-only skip to results', async () => {
            const game = createMatchGame('SP02');
            game.finalePoster = { title: 'Turbo Granny', tagline: 'No speed limits', svgScene: getFallbackPosterSvgScene('movie') };
            game.matchRoast = {
                spotlightCards: [
                    { badge: 'HIT', context: 'R3', text: 'Funny TV card 1' },
                    { badge: 'CHAOS', context: 'R2', text: 'Funny TV card 2' }
                ],
                byPlayerId: { p1: 'Secret note for Alice', p2: 'Secret note for Bob' }
            };
            game.finaleTtsAudio = {
                clipId: 'abcdef1234567890',
                buffer: createSampleWavBuffer(8),
                mimeType: 'audio/wav',
                voice: 'Algenib',
                model: 'gemini-3.8-flash-tts',
                durationSec: 8
            };

            const mockIo = { to: vi.fn().mockReturnThis(), emit: vi.fn() };
            await finishMatchAndStartSpotlightOrResults(mockIo, game);

            expect(game.phase).toBe('finale_spotlight');
            const tvState = getSanitizedGameState(game, { role: 'hostDisplay' });
            const p1State = getSanitizedGameState(game, { role: 'player', playerId: 'p1' });

            expect(tvState.finalePoster?.title).toBe('Turbo Granny');
            expect(tvState.spotlightRoasts).toHaveLength(2);
            expect(tvState.finaleTts?.url).toBe('/api/games/SP02/audio/abcdef1234567890');
            expect(tvState.personalRoast).toBeNull();
            expect(p1State.finaleTts).toBeNull(); // TTS never sent to players
            expect(p1State.personalRoast).toBeNull(); // Personal roast withheld until results

            // Non-host cannot skip spotlight
            handleSkipFinaleSpotlight(mockIo, { id: 'sock-p2', data: { gameId: 'SP02', playerId: 'p2' } }, { gameId: 'SP02' });
            expect(game.phase).toBe('finale_spotlight');

            // Host CAN skip straight to results
            handleSkipFinaleSpotlight(mockIo, { id: 'sock-p1', data: { gameId: 'SP02', playerId: 'p1' } }, { gameId: 'SP02' });
            expect(game.phase).toBe('results');

            const p1Results = getSanitizedGameState(game, { role: 'player', playerId: 'p1' });
            const p2Results = getSanitizedGameState(game, { role: 'player', playerId: 'p2' });
            expect(p1Results.personalRoast).toBe('Secret note for Alice');
            expect(p2Results.personalRoast).toBe('Secret note for Bob');
            expect(p1Results.finaleTts).toBeNull();

            // Restart wipes all spotlight/TTS buffers cleanly
            resetGameForRestart(game);
            expect(game.finalePoster).toBeNull();
            expect(game.matchRoast).toBeNull();
            expect(game.finaleTtsAudio).toBeNull();
        });

        it('skips finale_spotlight straight to results when no poster/roast is available and never increments geminiApiErrorCount', async () => {
            const game = createMatchGame('SP03');
            mockInteractionsCreate.mockRejectedValue(new Error('503 UNAVAILABLE'));

            const bonusPromise = startFinaleBonusGeneration(game);
            expect(bonusPromise).not.toBeNull();
            await bonusPromise;

            expect(game.geminiApiErrorCount).toBe(0);
            expect(game.finalePoster).toBeUndefined();
            expect(game.matchRoast).toBeUndefined();

            const mockIo = { to: vi.fn().mockReturnThis(), emit: vi.fn() };
            await finishMatchAndStartSpotlightOrResults(mockIo, game);
            expect(game.phase).toBe('results');
        });
    });
});
