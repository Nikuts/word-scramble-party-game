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
    FALLBACK_POSTER_CATALOG,
    getFallbackPosterIdsForMode,
    getFallbackPosterImageUrl,
    getDefaultPosterCopy,
    selectFallbackPosterArtId,
    resolveFallbackPosterArtId,
    sanitizeHexColor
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

function createSampleJpegBuffer() {
    const buf = Buffer.alloc(1024, 0xaa);
    buf[0] = 0xff;
    buf[1] = 0xd8;
    buf[2] = 0xff;
    return buf;
}

describe('Finale Spotlight, 2-Tier Smart Fallback, Cloudflare Flux & Post-Game AI Services', () => {
    const origEnv = {
        GEMINI_API_KEY: process.env.GEMINI_API_KEY,
        DISABLE_GEMINI_AI: process.env.DISABLE_GEMINI_AI,
        ENABLE_AI_ROAST: process.env.ENABLE_AI_ROAST,
        ENABLE_AI_POSTER: process.env.ENABLE_AI_POSTER,
        ENABLE_AI_TTS: process.env.ENABLE_AI_TTS,
        CLOUDFLARE_ACCOUNT_ID: process.env.CLOUDFLARE_ACCOUNT_ID,
        CLOUDFLARE_API_TOKEN: process.env.CLOUDFLARE_API_TOKEN
    };

    let geminiService;

    beforeEach(async () => {
        vi.resetModules();
        vi.unstubAllGlobals();
        mockInteractionsCreate.mockReset();
        process.env.GEMINI_API_KEY = 'test-mock-key';
        delete process.env.DISABLE_GEMINI_AI;
        delete process.env.ENABLE_AI_ROAST;
        delete process.env.ENABLE_AI_POSTER;
        delete process.env.ENABLE_AI_TTS;
        delete process.env.CLOUDFLARE_ACCOUNT_ID;
        delete process.env.CLOUDFLARE_API_TOKEN;
        geminiService = await import('../geminiService.js');
        geminiService.clearModelCooldownsForTest();
        Object.keys(manager.getGames()).forEach(id => manager.deleteGame(id));
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        Object.entries(origEnv).forEach(([k, v]) => {
            if (v === undefined) delete process.env[k];
            else process.env[k] = v;
        });
        Object.keys(manager.getGames()).forEach(id => manager.deleteGame(id));
    });

    describe('2-Tier Smart Fallback Poster Catalog & Selector (shared/posterUtils.js)', () => {
        it('exposes 4 curated .webp fallback IDs per Finale mode and sanitizes hex colors', () => {
            expect(Object.keys(FALLBACK_POSTER_CATALOG)).toEqual(['movie', 'product', 'news']);
            expect(getFallbackPosterIdsForMode('movie')).toHaveLength(4);
            expect(getFallbackPosterIdsForMode('product')).toHaveLength(4);
            expect(getFallbackPosterIdsForMode('news')).toHaveLength(4);
            expect(getFallbackPosterImageUrl('movie_horror')).toBe('/images/posters/movie_horror.webp');
            expect(getFallbackPosterImageUrl('invalid_id')).toBe('/images/posters/movie_action.webp');
            expect(sanitizeHexColor('#abc', '#000000')).toBe('#AABBCC');
            expect(sanitizeHexColor('javascript:alert(1)', '#FF00A8')).toBe('#FF00A8');
            expect(getDefaultPosterCopy('news', 'ua').stamp).toBe('НАЖИВО');
        });

        it('matches EN & UA genre/title keywords accurately in Tier 2 across all 3 modes', () => {
            // Movie mode (EN + UA)
            expect(selectFallbackPosterArtId({ finaleMode: 'movie', genre: 'Sci-Fi', title: 'Alien Portal' })).toBe('movie_scifi');
            expect(selectFallbackPosterArtId({ finaleMode: 'movie', genre: 'Жахи', title: 'Привид у підвалі' })).toBe('movie_horror');
            expect(selectFallbackPosterArtId({ finaleMode: 'movie', genre: 'Ромком', title: 'Весілля кота' })).toBe('movie_comedy');
            expect(selectFallbackPosterArtId({ finaleMode: 'movie', genre: 'Бойовик', title: 'Вікінг на кухні' })).toBe('movie_action');

            // Product mode (EN + UA)
            expect(selectFallbackPosterArtId({ finaleMode: 'product', genre: 'Smart Tech', title: 'WiFi Toaster 3000' })).toBe('product_gadget');
            expect(selectFallbackPosterArtId({ finaleMode: 'product', genre: 'Проклятий хіт', title: 'Вибуховий пранк' })).toBe('product_chaos');
            expect(selectFallbackPosterArtId({ finaleMode: 'product', genre: 'Краса і сон', title: 'Крем для подушки' })).toBe('product_lifestyle');
            expect(selectFallbackPosterArtId({ finaleMode: 'product', genre: 'Набір тижня', title: 'Коробка-сюрприз з доставкою' })).toBe('product_box');

            // News mode (EN + UA)
            expect(selectFallbackPosterArtId({ finaleMode: 'news', genre: 'Спорт', title: 'Фінал чемпіонату на стадіоні' })).toBe('news_arena');
            expect(selectFallbackPosterArtId({ finaleMode: 'news', genre: 'Місто', title: 'Мер та єноти у метро' })).toBe('news_city');
            expect(selectFallbackPosterArtId({ finaleMode: 'news', genre: 'Наука', title: 'Шторм і динозавр з космосу' })).toBe('news_science');
            expect(selectFallbackPosterArtId({ finaleMode: 'news', genre: 'Політика', title: 'Екстрений брифінг про бюджет' })).toBe('news_desk');
        });

        it('honors valid Tier 1 AI fallbackArtId, rejects cross-mode IDs, and avoids repeating lastUsedArtId on ties', () => {
            expect(resolveFallbackPosterArtId('movie_scifi', { finaleMode: 'movie', genre: 'Comedy', title: 'Funny' })).toBe('movie_scifi');
            // Cross-mode AI pick rejected -> Tier 2 takes over
            expect(resolveFallbackPosterArtId('product_box', { finaleMode: 'movie', genre: 'Horror', title: 'Ghost' })).toBe('movie_horror');

            // Zero-keyword match rotates away from lastUsedArtId
            const genericHighlight = { finaleMode: 'movie', genre: 'Misc', title: 'Untitled Pitch' };
            const firstPick = selectFallbackPosterArtId(genericHighlight, null);
            const secondPick = selectFallbackPosterArtId(genericHighlight, firstPick);
            expect(secondPick).not.toBe(firstPick);
        });

        it('prevents substring false positives on short EN and UA keywords via word tokenization', () => {
            // 'waiter'/'train' must not match 'ai' -> movie_scifi when 'action' matches
            expect(selectFallbackPosterArtId({ finaleMode: 'movie', genre: 'Action', title: 'Waiter on a Train' })).toBe('movie_action');
            // 'space' must not match 'spa' -> product_lifestyle when 'gadget' matches
            expect(selectFallbackPosterArtId({ finaleMode: 'product', genre: 'Tech', title: 'Space Machine' })).toBe('product_gadget');
            // 'звичайний' must not match 'чай', 'магазин' must not match 'маг', 'камера' must not match 'мер'
            expect(selectFallbackPosterArtId({ finaleMode: 'product', genre: 'Коробка', title: 'Звичайний набір' })).toBe('product_box');
            expect(selectFallbackPosterArtId({ finaleMode: 'movie', genre: 'Комедія', title: 'Магазин сміху' })).toBe('movie_comedy');
            expect(selectFallbackPosterArtId({ finaleMode: 'news', genre: 'Економіка', title: 'Камера в банку' })).toBe('news_desk');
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

    describe('Post-Game AI Generation (Merged Roast+PosterMeta + Cloudflare Flux + Option A TTS)', () => {
        it('generateMatchRoast merges roast cards, player notes, and posterMeta in a single Gemini call', async () => {
            mockInteractionsCreate.mockResolvedValueOnce({
                output_text: JSON.stringify({
                    spotlightCards: [
                        { badge: 'CROWD HIT', context: 'R2 Sweep', text: 'Alice stole the lobby cleanly.' },
                        { badge: 'BRICK ALERT', context: 'R1 Chaos', text: 'Bob tried poetry at 2am.' }
                    ],
                    playerNotes: [
                        { playerId: 'p1', note: 'Champion energy all match!' },
                        { playerId: 'p2', note: 'Solid effort, chaotic verbs.' }
                    ],
                    posterMeta: {
                        imagePrompt: 'Retro neon Viking holding a glowing cyan Allen wrench inside a maze',
                        fallbackArtId: 'movie_action',
                        stamp: 'CERTIFIED HIT',
                        critic: '5/5 Stars!',
                        accent: '#00cffd',
                        secondary: '#ff00a8',
                        ttsScript: 'This summer... Allen Wrench of Destiny!'
                    }
                })
            });

            const result = await geminiService.generateMatchRoast(
                { theme: 'Vikings at IKEA', language: 'en', spotlightContext: 'ctx', playersContext: 'p1, p2' },
                {
                    highlight: {
                        finaleMode: 'movie',
                        genre: 'Action',
                        premise: 'Vikings trapped in IKEA',
                        title: 'Allen Wrench of Destiny',
                        tagline: 'Zero survivors.'
                    }
                }
            );

            expect(mockInteractionsCreate).toHaveBeenCalledTimes(1);
            expect(result.spotlightCards).toHaveLength(2);
            expect(result.byPlayerId.p1).toBe('Champion energy all match!');
            expect(result.posterMeta.fallbackArtId).toBe('movie_action');
            expect(result.posterMeta.accent).toBe('#00CFFD');
            expect(result.posterMeta.ttsScript).toBe('This summer... Allen Wrench of Destiny!');
        });

        it('omits spotlightCards and playerNotes from responseSchema when ENABLE_AI_ROAST=0 and ENABLE_AI_POSTER=1', () => {
            const schemaNoRoast = geminiService.buildMatchRoastResponseSchema(true, ['movie_action'], false);
            expect(schemaNoRoast.required).toEqual(['posterMeta']);
            expect(schemaNoRoast.properties.spotlightCards).toBeUndefined();
            expect(schemaNoRoast.properties.playerNotes).toBeUndefined();
            expect(schemaNoRoast.properties.posterMeta.properties.fallbackArtId.enum).toEqual(['movie_action']);
        });

        it('generateCloudflarePosterImage supports JSON base64 & binary responses and fails cleanly on error/missing creds', async () => {
            // Unconfigured returns null without fetching
            expect(await geminiService.generateCloudflarePosterImage('Retro neon cat')).toBeNull();

            process.env.CLOUDFLARE_ACCOUNT_ID = 'cf-acct-123';
            process.env.CLOUDFLARE_API_TOKEN = 'cf-token-xyz';
            const jpegBuf = createSampleJpegBuffer();

            const fetchMock = vi.fn()
                .mockResolvedValueOnce({
                    ok: true,
                    headers: { get: () => 'application/json' },
                    json: async () => ({ success: true, result: { image: jpegBuf.toString('base64') } })
                })
                .mockResolvedValueOnce({
                    ok: true,
                    headers: { get: () => 'image/jpeg' },
                    arrayBuffer: async () => jpegBuf
                })
                .mockResolvedValueOnce({
                    ok: false,
                    status: 429,
                    headers: { get: () => 'application/json' }
                });
            vi.stubGlobal('fetch', fetchMock);

            const jsonImg = await geminiService.generateCloudflarePosterImage('Neon cat poster');
            expect(Buffer.isBuffer(jsonImg?.buffer)).toBe(true);
            expect(jsonImg.mimeType).toBe('image/jpeg');
            expect(fetchMock.mock.calls[0][0]).toContain('/accounts/cf-acct-123/ai/run/@cf/black-forest-labs/flux-1-schnell');

            const binImg = await geminiService.generateCloudflarePosterImage('Neon cat poster 2');
            expect(Buffer.isBuffer(binImg?.buffer)).toBe(true);
            expect(binImg.mimeType).toBe('image/jpeg');

            const errImg = await geminiService.generateCloudflarePosterImage('Neon cat poster 3');
            expect(errImg).toBeNull();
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

    describe('Spotlight Phase Lifecycle, Privacy Filtering, Skip Auth & Cloudflare/Fallback Orchestration', () => {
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
                finalePosterImage: null,
                lastFallbackPosterArtByMode: {},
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
                        premise: 'Two grandmas race across Saturn',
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

        it('stores live Cloudflare poster in game.finalePosterImage when both Gemini and Cloudflare succeed, and falls back to smart .webp when Cloudflare fails', async () => {
            process.env.CLOUDFLARE_ACCOUNT_ID = 'cf-acct';
            process.env.CLOUDFLARE_API_TOKEN = 'cf-tok';
            const jpegBuf = createSampleJpegBuffer();

            const validGeminiJson = JSON.stringify({
                spotlightCards: [
                    { badge: 'HIT', context: 'R3', text: 'Grandma chaos wins the lobby.' },
                    { badge: 'BOLD', context: 'R2', text: 'Zero brakes on Saturn.' }
                ],
                playerNotes: [
                    { playerId: 'p1', note: 'Fastest grandma alive.' },
                    { playerId: 'p2', note: 'Needs more bingo.' }
                ],
                posterMeta: {
                    imagePrompt: 'Two cyberpunk grandmas racing rocket scooters around Saturn',
                    fallbackArtId: 'movie_scifi',
                    stamp: 'WARP HIT',
                    critic: '5/5 Stars!',
                    accent: '#00cffd',
                    secondary: '#ff00a8',
                    ttsScript: ''
                }
            });

            // 1. Both Gemini and Cloudflare succeed
            mockInteractionsCreate.mockResolvedValueOnce({ output_text: validGeminiJson });
            vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({
                ok: true,
                headers: { get: () => 'image/jpeg' },
                arrayBuffer: async () => jpegBuf
            }));

            const g1 = createMatchGame('CF01');
            process.env.ENABLE_AI_TTS = '0';
            await startFinaleBonusGeneration(g1);

            expect(g1.finalePoster?.isFallbackArt).toBe(false);
            expect(g1.finalePoster?.imageUrl).toMatch(/^\/api\/games\/CF01\/poster\/[a-f0-9]{24}$/);
            expect(Buffer.isBuffer(g1.finalePosterImage?.buffer)).toBe(true);

            // 2. Gemini succeeds, Cloudflare fails -> uses 2-tier smart .webp fallback
            const g2 = createMatchGame('CF02');
            mockInteractionsCreate.mockResolvedValueOnce({ output_text: validGeminiJson });
            vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({ ok: false, status: 500, headers: { get: () => '' } }));

            await startFinaleBonusGeneration(g2);

            expect(g2.finalePoster?.isFallbackArt).toBe(true);
            expect(g2.finalePoster?.imageUrl).toBe('/images/posters/movie_scifi.webp');
            expect(g2.finalePosterImage).toBeNull();
        });

        it('enters finale_spotlight when poster/roast exist, enforces per-viewer privacy, and allows Host-only skip to results', async () => {
            const game = createMatchGame('SP02');
            game.finalePoster = {
                title: 'Turbo Granny',
                tagline: 'No speed limits',
                imageUrl: getFallbackPosterImageUrl('movie_scifi'),
                isFallbackArt: true
            };
            game.finalePosterImage = {
                clipId: '1234567890abcdef12345678',
                buffer: createSampleJpegBuffer(),
                mimeType: 'image/jpeg'
            };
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
            game.lastFallbackPosterArtByMode = { movie: 'movie_scifi' };

            const mockIo = { to: vi.fn().mockReturnThis(), emit: vi.fn() };
            await finishMatchAndStartSpotlightOrResults(mockIo, game);

            expect(game.phase).toBe('finale_spotlight');
            const tvState = getSanitizedGameState(game, { role: 'hostDisplay' });
            const p1State = getSanitizedGameState(game, { role: 'player', playerId: 'p1' });

            expect(tvState.finalePoster?.title).toBe('Turbo Granny');
            expect(tvState.finalePosterImage).toBeUndefined();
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
            // endGame frees the heavy TTS WAV buffer immediately while keeping poster image for results/PNG export
            expect(game.finaleTtsAudio).toBeNull();
            expect(Buffer.isBuffer(game.finalePosterImage?.buffer)).toBe(true);

            // Restart wipes all spotlight/poster/TTS buffers cleanly while keeping anti-repeat mode history
            resetGameForRestart(game);
            expect(game.finalePoster).toBeNull();
            expect(game.finalePosterImage).toBeNull();
            expect(game.matchRoast).toBeNull();
            expect(game.finaleTtsAudio).toBeNull();
            expect(game.lastFallbackPosterArtByMode.movie).toBe('movie_scifi');
        });

        it('waits for slow Cloudflare poster completion instead of dropping poster/TTS, and falls back to .webp if grace expires', async () => {
            process.env.CLOUDFLARE_ACCOUNT_ID = 'cf-acct';
            process.env.CLOUDFLARE_API_TOKEN = 'cf-tok';
            process.env.ENABLE_AI_TTS = '0';

            const geminiJson = JSON.stringify({
                spotlightCards: [
                    { badge: 'HIT', context: 'R3', text: 'Fast card.' },
                    { badge: 'CHAOS', context: 'R2', text: 'Second card.' }
                ],
                playerNotes: [
                    { playerId: 'p1', note: 'Note 1' },
                    { playerId: 'p2', note: 'Note 2' }
                ],
                posterMeta: {
                    imagePrompt: 'Cyberpunk cat',
                    fallbackArtId: 'movie_scifi',
                    stamp: 'WARP HIT',
                    critic: '5/5',
                    accent: '#00cffd',
                    secondary: '#ff00a8',
                    ttsScript: ''
                }
            });

            // 1. Cloudflare completes in 150ms -> finishMatchAndStartSpotlightOrResults waits and gets live image + roast atomically
            const gSlowSuccess = createMatchGame('RC01');
            const jpegBuf = createSampleJpegBuffer();
            mockInteractionsCreate.mockResolvedValueOnce({ output_text: geminiJson });
            vi.stubGlobal('fetch', vi.fn().mockImplementationOnce(async () => {
                await new Promise(r => setTimeout(r, 150));
                return {
                    ok: true,
                    headers: { get: () => 'image/jpeg' },
                    arrayBuffer: async () => jpegBuf
                };
            }));

            startFinaleBonusGeneration(gSlowSuccess);
            const mockIo1 = { to: vi.fn().mockReturnThis(), emit: vi.fn() };
            await finishMatchAndStartSpotlightOrResults(mockIo1, gSlowSuccess);

            expect(gSlowSuccess.phase).toBe('finale_spotlight');
            expect(gSlowSuccess.matchRoast?.spotlightCards).toHaveLength(2);
            expect(gSlowSuccess.finalePoster?.isFallbackArt).toBe(false);
            expect(gSlowSuccess.finalePoster?.imageUrl).toMatch(/^\/api\/games\/RC01\/poster\/[a-f0-9]{24}$/);

            // 2. If grace expires while Cloudflare is still pending, commitPendingSpotlightFallback commits smart .webp poster + roast
            const gGrace = createMatchGame('RC02');
            mockInteractionsCreate.mockResolvedValueOnce({ output_text: geminiJson });
            let resolveCf;
            vi.stubGlobal('fetch', vi.fn().mockImplementationOnce(() => new Promise(res => { resolveCf = res; })));

            startFinaleBonusGeneration(gGrace);
            // Wait long enough for Gemini mock to settle and enter Cloudflare wait (so commitPendingSpotlightFallback is armed)
            await new Promise(r => setTimeout(r, 20));
            expect(typeof gGrace.commitPendingSpotlightFallback).toBe('function');
            gGrace.commitPendingSpotlightFallback();
            expect(gGrace.matchRoast?.spotlightCards).toHaveLength(2);
            expect(gGrace.finalePoster?.isFallbackArt).toBe(true);
            expect(gGrace.finalePoster?.imageUrl).toBe('/images/posters/movie_scifi.webp');

            // Unblock dangling fetch cleanly and mark phase moved so late settlement is ignored
            gGrace.phase = 'finale_spotlight';
            resolveCf({ ok: false, status: 500, headers: { get: () => '' } });
            await gGrace.finaleBonusPromise;
            expect(gGrace.finalePoster?.isFallbackArt).toBe(true);
        });

        it('skips finale_spotlight straight to results when both Gemini and Cloudflare fail and never increments geminiApiErrorCount', async () => {
            process.env.CLOUDFLARE_ACCOUNT_ID = 'cf-acct';
            process.env.CLOUDFLARE_API_TOKEN = 'cf-tok';
            const game = createMatchGame('SP03');
            mockInteractionsCreate.mockRejectedValue(new Error('503 UNAVAILABLE'));
            vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('CF network fail')));

            const bonusPromise = startFinaleBonusGeneration(game);
            expect(bonusPromise).not.toBeNull();
            await bonusPromise;

            expect(game.geminiApiErrorCount).toBe(0);
            expect(game.finalePoster).toBeUndefined();
            expect(game.finalePosterImage).toBeNull();
            expect(game.matchRoast).toBeUndefined();

            const mockIo = { to: vi.fn().mockReturnThis(), emit: vi.fn() };
            await finishMatchAndStartSpotlightOrResults(mockIo, game);
            expect(game.phase).toBe('results');
        });

        it('broadcasts generic finalizing_results loading state and commits deterministic .webp fallback if Gemini is still pending past graceMs', async () => {
            process.env.ENABLE_AI_TTS = '0';
            const game = createMatchGame('SLW1');

            let resolveGemini;
            mockInteractionsCreate.mockImplementationOnce(() => new Promise(res => { resolveGemini = res; }));

            startFinaleBonusGeneration(game);
            const observedPhases = [];
            const mockIo = {
                to: vi.fn().mockReturnThis(),
                emit: vi.fn((event, payload) => {
                    if (event === 'game-state-update' && payload?.phase) {
                        observedPhases.push(payload.phase);
                    }
                })
            };

            await finishMatchAndStartSpotlightOrResults(mockIo, game, { graceMs: 30 });

            expect(observedPhases).toContain('finalizing_results');
            expect(game.phase).toBe('finale_spotlight');
            expect(game.finalePoster?.isFallbackArt).toBe(true);
            expect(game.finalePoster?.imageUrl).toBe('/images/posters/movie_scifi.webp');
            expect(game.finalePoster?.title).toBe('Turbo Granny');

            // Unblock dangling mock cleanly
            resolveGemini({ output_text: '{}' });
            await game.finaleBonusPromise;
        });

        it('broadcasts finalizing_results then skips cleanly to results when Gemini and Cloudflare both fail during the grace wait', async () => {
            process.env.CLOUDFLARE_ACCOUNT_ID = 'cf-acct';
            process.env.CLOUDFLARE_API_TOKEN = 'cf-tok';
            const game = createMatchGame('SLW2');

            mockInteractionsCreate.mockImplementationOnce(async () => {
                await new Promise(r => setTimeout(r, 20));
                throw new Error('503 UNAVAILABLE');
            });
            vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('CF network fail')));

            startFinaleBonusGeneration(game);
            const observedPhases = [];
            const mockIo = {
                to: vi.fn().mockReturnThis(),
                emit: vi.fn((event, payload) => {
                    if (event === 'game-state-update' && payload?.phase) {
                        observedPhases.push(payload.phase);
                    }
                })
            };

            await finishMatchAndStartSpotlightOrResults(mockIo, game, { graceMs: 250 });

            expect(observedPhases).toContain('finalizing_results');
            expect(game.phase).toBe('results');
            expect(game.finalePoster).toBeUndefined();
        });
    });
});
