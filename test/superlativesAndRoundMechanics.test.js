import { describe, it, expect, vi } from 'vitest';
import { calculateGameSuperlatives } from '../game/services/gameService.js';
import { generateBattleSchedule, calculateBattlePoints } from '../game/services/battleService.js';
import { handleRerollQuestion, handleSubmitBattleAnswer } from '../game/handlers/gameplayHandlers.js';
import { formatAccoladeStat } from '../src/lib/accolades.js';
import * as timerService from '../game/services/timerService.js';
import * as manager from '../game/manager.js';

describe('Superlatives, FormatConfig & Question Re-Roll Mechanics', () => {
    describe('calculateGameSuperlatives', () => {
        it('calculates Ammo Factory, Rainbow Alchemist, Clean Sweeper, Minimalist, and Shakespeare accurately', () => {
            const mockGame = {
                players: [
                    { id: 'p1', name: 'Alice', score: 1000 },
                    { id: 'p2', name: 'Bob', score: 800 },
                    { id: 'p3', name: 'Charlie', score: 600 }
                ],
                battleHistory: [
                    {
                        id: 'b-1-0',
                        winnerId: 'p1',
                        answers: {
                            p1: 'I love cats and dogs.',
                            p2: 'Super gigantic robotic laser dinosaur flying above trees.'
                        },
                        royalties: [
                            { authorId: 'p3', recipientId: 'p1', royalty: 100 },
                            { authorId: 'p3', recipientId: 'p1', royalty: 50 }
                        ],
                        scoreBreakdown: {
                            p1: { rainbowBonus: 200, sweepBonus: 150 },
                            p2: { rainbowBonus: 0, sweepBonus: 0 }
                        }
                    }
                ],
                battleSchedule: [
                    {
                        id: 'b-2-0',
                        winnerId: 'p2',
                        answers: {
                            p1: 'Short win',
                            p2: { title: 'The Ultimate Epic Saga Across Infinite Galaxies', tagline: 'A truly extraordinary adventure that never ends' }
                        },
                        royalties: [
                            { authorId: 'p1', recipientId: 'p2', royalty: 75 }
                        ],
                        scoreBreakdown: {
                            p1: { rainbowBonus: 0, sweepBonus: 0 },
                            p2: { rainbowBonus: 200, sweepBonus: 300 }
                        }
                    }
                ]
            };

            const superlatives = calculateGameSuperlatives(mockGame);

            // Ammo Factory: p3 earned 150 royalties total
            expect(superlatives.ammoFactory).toBeDefined();
            expect(superlatives.ammoFactory.playerId).toBe('p3');
            expect(superlatives.ammoFactory.value).toBe(150);

            // Clean Sweeper: p1 and p2 both have 1 sweep -> both are in playerIds (A7)
            expect(superlatives.cleanSweeper).toBeDefined();
            expect(superlatives.cleanSweeper.playerIds).toEqual(['p1', 'p2']);

            // Rainbow Alchemist: p1 and p2 both have 1 -> both are in playerIds (A7)
            expect(superlatives.rainbowAlchemist).toBeDefined();
            expect(superlatives.rainbowAlchemist.playerIds).toEqual(['p1', 'p2']);

            // Minimalist: shortest winning answer is 'I love cats and dogs.' (5 words)
            expect(superlatives.minimalist).toBeDefined();
            expect(superlatives.minimalist.playerId).toBe('p1');

            // Shakespeare: longest winning answer is p2 movie answer
            expect(superlatives.shakespeare).toBeDefined();
            expect(superlatives.shakespeare.playerId).toBe('p2');
        });

        it('includes tied battle winners in minimalist and shakespeare calculations', () => {
            const tiedGame = {
                players: [
                    { id: 'p1', name: 'Alice', score: 600 },
                    { id: 'p2', name: 'Bob', score: 600 }
                ],
                battleHistory: [
                    {
                        id: 'b-tie-0',
                        winnerId: null,
                        answers: {
                            p1: 'Short punch',
                            p2: 'An extraordinarily verbose winning answer for everyone'
                        },
                        scoreBreakdown: {
                            p1: { winBonus: 100 },
                            p2: { winBonus: 100 }
                        }
                    }
                ],
                battleSchedule: []
            };
            const sups = calculateGameSuperlatives(tiedGame);
            expect(sups.minimalist?.playerId).toBe('p1');
            expect(sups.shakespeare?.playerId).toBe('p2');
        });

        it('calculates all 9 new accolades accurately with threshold & anti-spam guards', () => {
            const richGame = {
                language: 'en',
                players: [
                    { id: 'p1', name: 'Alice', score: 1500 },
                    { id: 'p2', name: 'Bob', score: 1400 },
                    { id: 'p3', name: 'Charlie', score: 1300 },
                    { id: 'p4', name: 'Diana', score: 900 },
                    { id: 'p5', name: 'Evan', score: 700 },
                    { id: 'p6', name: 'Fiona', score: 500 }
                ],
                round2Ranks: {
                    p1: 1,
                    p2: 2,
                    p3: 5, // bottom half of 6P -> climbed to #3 (Comeback Kid: jump 2)
                    p4: 3,
                    p5: 4,
                    p6: 6
                },
                battleHistory: [
                    {
                        id: 'b-1-0',
                        competitors: ['p1', 'p2'],
                        winnerId: 'p1',
                        answers: {
                            p1: 'haunted goblin disco shoes',
                            p2: 'very long elaborate answer with nine strange words inside'
                        },
                        promptWordsUsed: { p1: 2, p2: 1 },
                        submissionTiming: {
                            p1: { elapsedMs: 8400, remainingMs: 42000, timedOut: false },
                            p2: { elapsedMs: 1200, remainingMs: 49000, timedOut: false } // Did NOT win -> ignored by Quickdraw
                        },
                        votes: { p3: 'p1', p4: 'p1', p5: 'p1', p6: 'p1' },
                        royalties: [
                            { authorId: 'p4', usedBy: 'p1', points: 50 },
                            { authorId: 'p5', usedBy: 'p2', points: 50 } // Losing answer -> not Ghostwriter
                        ],
                        revealReactions: {
                            p1: 9, // Self-reactions excluded from Crowd Pleaser
                            p2: 1,
                            p3: 2
                        },
                        scoreBreakdown: {
                            p1: { votes: 4, winBonus: 200, sweepBonus: 150, rainbowBonus: 0 },
                            p2: { votes: 0, winBonus: 0, sweepBonus: 0, rainbowBonus: 0 }
                        }
                    },
                    {
                        id: 'b-2-0',
                        competitors: ['p2', 'p4'],
                        winnerId: 'p2',
                        answers: {
                            p2: 'turbo ferret eats pizza fast',
                            p4: 'sad quiet goblin reads old tax law'
                        },
                        promptWordsUsed: { p2: 3, p4: 2 },
                        submissionTiming: {
                            p2: { elapsedMs: 65000, remainingMs: 2400, timedOut: false }, // Buzzer Beater (3s left)
                            p4: { elapsedMs: 5000, remainingMs: 48000, timedOut: true } // timedOut=true -> excluded
                        },
                        votes: { p1: 'p2', p3: 'p2', p5: 'p4', p6: 'p4' }, // p4 never wins overall, collects votes
                        royalties: [
                            { authorId: 'p4', usedBy: 'p2', points: 75 } // p4's 2nd winning-answer power -> Ghostwriter=2
                        ],
                        revealReactions: {
                            p3: 2,
                            p5: 1
                        },
                        scoreBreakdown: {
                            p2: { votes: 2, winBonus: 300, sweepBonus: 0, rainbowBonus: 0 },
                            p4: { votes: 2, winBonus: 0, sweepBonus: 0, rainbowBonus: 0 }
                        }
                    },
                    {
                        id: 'b-2-1',
                        competitors: ['p1', 'p3'],
                        winnerId: 'p3',
                        answers: {
                            p1: 'calm banana in space',
                            p3: 'loud microwave screams at moon'
                        },
                        promptWordsUsed: { p1: 1, p3: 1 },
                        submissionTiming: {
                            p3: { elapsedMs: 14000, remainingMs: 30000, timedOut: false }
                        },
                        votes: { p2: 'p3', p5: 'p4', p6: 'p3' }, // wait: p5 voted p3's opponent p1 below
                        royalties: [],
                        revealReactions: { p1: 1, p2: 1 },
                        scoreBreakdown: {
                            p1: { votes: 0, winBonus: 0, sweepBonus: 0, rainbowBonus: 0 },
                            p3: { votes: 2, winBonus: 300, sweepBonus: 0, rainbowBonus: 0 }
                        }
                    }
                ],
                battleSchedule: [
                    {
                        id: 'b-3-0',
                        competitors: ['p1', 'p5'],
                        winnerId: 'p1',
                        answers: {
                            p1: { title: 'Disco Pizza', tagline: 'Never surrender' },
                            p5: { title: 'Sad Tax Audit', tagline: 'All day' }
                        },
                        promptWordsUsed: { p1: 1, p5: 0 },
                        submissionTiming: {
                            p1: { elapsedMs: 25000, remainingMs: 18000, timedOut: false }
                        },
                        votes: { p3: 'p1', p4: 'p1', p6: 'p5' },
                        royalties: [],
                        revealReactions: { p2: 2, p4: 2 },
                        scoreBreakdown: {
                            p1: { votes: 2, winBonus: 500, sweepBonus: 0, rainbowBonus: 0 },
                            p5: { votes: 1, winBonus: 0, sweepBonus: 0, rainbowBonus: 0 }
                        }
                    }
                ]
            };

            const sups = calculateGameSuperlatives(richGame);

            expect(sups.ghostwriter?.playerId).toBe('p4');
            expect(sups.ghostwriter?.value).toBe(2);

            // p3 voted in b-1-0 (for p1) and b-3-0 (for p1): 2/2 = 100%
            expect(sups.secretAdmirer?.playerId).toBe('p3');
            expect(sups.secretAdmirer?.targetPlayerId).toBe('p1');
            expect(sups.secretAdmirer?.value).toBe(2);
            expect(sups.secretAdmirer?.rate).toBe(100);

            // Non-winners: p4 got 2 votes, p5 got 1 vote -> p4 Robbed Genius
            expect(sups.robbedGenius?.playerId).toBe('p4');
            expect(sups.robbedGenius?.value).toBe(2);

            // Prompt Pirate: p1 (2 + 1) = 3 votes/won; p2 (3 only in won battle, b-1-0 had 0 votes) = 3 -> tie p1 & p2 (wait p1 won b-1-0 (2) + b-3-0 (1) = 3, p4 had 2 votes in b-2-0 (2))
            expect(sups.promptPirate?.playerIds).toEqual(['p1', 'p2']);
            expect(sups.promptPirate?.value).toBe(3);

            // Quickdraw: p1 won b-1-0 in 8400ms -> 8s (p2's 1200ms lost, p4 timedOut=true excluded)
            expect(sups.quickdraw?.playerId).toBe('p1');
            expect(sups.quickdraw?.value).toBe(8);

            // Buzzer Beater: p2 won b-2-0 with 2400ms remaining -> ceil = 3s
            expect(sups.buzzerBeater?.playerId).toBe('p2');
            expect(sups.buzzerBeater?.value).toBe(3);

            // Crowd Pleaser: p1 got (2+1)=3 in b-1-0 + (2+2)=4 in b-3-0 = 7 (self reactions ignored)
            expect(sups.crowdPleaser?.playerId).toBe('p1');
            expect(sups.crowdPleaser?.value).toBe(7);

            // Bricklayer: p2 in b-1-0 wrote 9 words and got 0 votes
            expect(sups.bricklayer?.playerId).toBe('p2');
            expect(sups.bricklayer?.count).toBe(9);

            // Comeback Kid: p3 went from rank 5 -> rank 3 (jump 2)
            expect(sups.comebackKid?.playerId).toBe('p3');
            expect(sups.comebackKid?.fromRank).toBe(5);
            expect(sups.comebackKid?.toRank).toBe(3);
            expect(sups.comebackKid?.value).toBe(2);
        });

        it('omits robbedGenius, bricklayer, and promptPirate cleanly when thresholds are not met and records promptWordsUsed in calculateBattlePoints', () => {
            const game = {
                id: 'BP1',
                language: 'en',
                currentRound: 1,
                players: [
                    { id: 'p1', name: 'A', score: 0 },
                    { id: 'p2', name: 'B', score: 0 },
                    { id: 'p3', name: 'C', score: 0 }
                ],
                round2Ranks: { p1: 1, p2: 2, p3: 3 }
            };
            const battle = {
                id: 'b-1-0',
                competitors: ['p1', 'p2'],
                promptTokens: [{ id: 'p_0', text: 'haunted' }, { id: 'p_1', text: 'toaster' }],
                wordBanks: {
                    p1: [{ id: 'b_0', text: 'exploded', authorId: 'p3', source: 'bank' }],
                    p2: [{ id: 'b_1', text: 'danced', authorId: 'p3', source: 'bank' }]
                },
                answerTileIds: {
                    p1: ['p_0', 'p_1', 'b_0'],
                    p2: ['b_1']
                },
                answers: {
                    p1: 'haunted toaster exploded',
                    p2: 'danced'
                },
                votes: { p3: 'p1' }
            };

            calculateBattlePoints(game, battle);
            expect(battle.promptWordsUsed.p1).toBe(2);
            expect(battle.promptWordsUsed.p2).toBe(0);

            const sups = calculateGameSuperlatives({
                language: 'en',
                players: game.players,
                battleHistory: [battle],
                battleSchedule: []
            });
            expect(sups.promptPirate?.playerId).toBe('p1');
            expect(sups.promptPirate?.value).toBe(2);
            expect(sups.robbedGenius).toBeUndefined(); // Non-winner p2 had 0 votes
            expect(sups.bricklayer).toBeUndefined(); // p2 had only 1 word (< 8)
            expect(sups.comebackKid).toBeUndefined(); // Only 3 players
        });
    });

    describe('generateBattleSchedule with FormatConfig', () => {
        it('attaches data-driven single_line formatConfig for regular rounds', () => {
            const game = {
                id: 'TEST',
                currentRound: 1,
                players: [{ id: 'p1' }, { id: 'p2' }, { id: 'p3' }],
                playerAnswers: { p1: {}, p2: {}, p3: {} }
            };
            const prompts = ['Slogan for a bad gym:'];
            generateBattleSchedule(game, prompts, false);

            expect(game.battleSchedule).toHaveLength(3);
            game.battleSchedule.forEach(battle => {
                expect(battle.formatConfig).toBeDefined();
                expect(battle.formatConfig.formatType).toBe('single_line');
                expect(battle.formatConfig.lines).toHaveLength(1);
                expect(battle.formatConfig.lines[0].id).toBe('main');
            });
        });

        it('attaches data-driven multi_line formatConfig for final movie round', () => {
            const game = {
                id: 'TEST',
                currentRound: 3,
                players: [{ id: 'p1' }, { id: 'p2' }, { id: 'p3' }],
                playerAnswers: { p1: {}, p2: {}, p3: {} }
            };
            const finalPrompts = [
                { genre: 'Sci-Fi Comedy', premise: 'A hamster invents time travel.' },
                { genre: 'Action Thriller', premise: 'Secret agents in a supermarket.' },
                { genre: 'Chaotic Romance', premise: 'Two aliens fall in love.' }
            ];
            generateBattleSchedule(game, finalPrompts, true);

            expect(game.battleSchedule).toHaveLength(3);
            game.battleSchedule.forEach(battle => {
                expect(battle.formatConfig).toBeDefined();
                expect(battle.formatConfig.formatType).toBe('multi_line');
                expect(battle.formatConfig.lines).toHaveLength(2);
                expect(battle.formatConfig.lines[0].id).toBe('title');
                expect(battle.formatConfig.lines[1].id).toBe('tagline');
            });
        });
    });

    describe('handleRerollQuestion', () => {
        it('swaps question with reserve and decrements rerollsLeft', () => {
            const mockIo = { to: () => ({ emit: () => {} }) };
            const mockSocket = { id: 's1', data: { gameId: 'RROL', playerId: 'p1' } };
            const gameId = 'RROL';
            const game = {
                id: gameId,
                language: 'en',
                phase: 'question',
                players: [{ id: 'p1', name: 'Alice', socketId: 's1' }],
                playerAnswers: {
                    p1: {
                        questions: [
                            { id: 'q-1-0-p1', text: 'Old boring question', answer: '' }
                        ],
                        rerollsLeft: 1,
                        submittedAll: false
                    }
                },
                reserveQuestions: {
                    p1: ['Brand new exciting reserve question!']
                }
            };
            manager.addGame(gameId, game);

            handleRerollQuestion(mockIo, mockSocket, {
                gameId,
                playerId: 'p1',
                questionId: 'q-1-0-p1'
            });

            expect(game.playerAnswers.p1.questions[0].text).toBe('Brand new exciting reserve question!');
            expect(game.playerAnswers.p1.rerollsLeft).toBe(0);

            // Attempting second reroll should fail
            handleRerollQuestion(mockIo, mockSocket, {
                gameId,
                playerId: 'p1',
                questionId: 'q-1-0-p1'
            });
            expect(game.playerAnswers.p1.questions[0].text).toBe('Brand new exciting reserve question!');
            expect(game.playerAnswers.p1.rerollsLeft).toBe(0);
        });
    });

    describe('pauseTimer / resumeTimer Quickdraw elapsedMs accuracy', () => {
        it('shifts phaseStartTime forward by paused duration so paused disconnect time is excluded from elapsedMs', () => {
            vi.useFakeTimers();
            const gameId = 'PAUS';
            const mockIo = { to: () => ({ emit: () => {} }) };
            const mockSocket = { id: 's1', data: { gameId, playerId: 'p1' } };
            const game = {
                id: gameId,
                language: 'en',
                phase: 'battle_get_ready',
                currentRound: 1,
                players: [
                    { id: 'p1', name: 'Alice', socketId: 's1' },
                    { id: 'p2', name: 'Bob', socketId: 's2' }
                ],
                battleSchedule: [
                    {
                        id: 'b-1-0',
                        competitors: ['p1', 'p2'],
                        prompt: 'Test prompt',
                        promptTokens: [],
                        wordBanks: {
                            p1: [{ id: 'w1', text: 'hello', source: 'fallback' }],
                            p2: [{ id: 'w2', text: 'world', source: 'fallback' }]
                        },
                        answers: {},
                        votes: {}
                    }
                ],
                partialAnswers: {},
                playerUsedBundles: {}
            };
            manager.addGame(gameId, game);

            try {
                vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
                timerService.startPhaseTimer(mockIo, game, 'battle_answering', 60, () => {});
                const initialStartTime = game.phaseStartTime;

                // 5s of active play before pausing
                vi.advanceTimersByTime(5000);
                timerService.pauseTimer(game);
                expect(game.isPaused).toBe(true);
                expect(game.pausedAt).toBe(initialStartTime + 5000);

                // 30s paused disconnect gap
                vi.advanceTimersByTime(30000);
                timerService.resumeTimer(mockIo, game);
                expect(game.isPaused).toBe(false);
                expect(game.pausedAt).toBeNull();
                expect(game.phaseStartTime).toBe(initialStartTime + 30000);

                // 4s more active play before Alice submits (total active = 9s)
                vi.advanceTimersByTime(4000);
                handleSubmitBattleAnswer(mockIo, mockSocket, {
                    gameId,
                    playerId: 'p1',
                    battleId: 'b-1-0',
                    tileIds: ['w1']
                });

                const timing = game.battleSchedule[0].submissionTiming?.p1;
                expect(timing).toBeDefined();
                expect(timing.timedOut).toBe(false);
                expect(timing.elapsedMs).toBe(9000);
            } finally {
                timerService.clearPhaseTimer(game);
                manager.deleteGame(gameId);
                vi.useRealTimers();
            }
        });
    });

    describe('formatAccoladeStat Secret Admirer tie resolution', () => {
        it('resolves each tied voter to their own target on mobile and falls back to ratio on Host Podium when targets differ', () => {
            const players = [
                { id: 'p1', name: 'Alice' },
                { id: 'p2', name: 'Bob' },
                { id: 'p4', name: 'Diana' },
                { id: 'p5', name: 'Evan' }
            ];
            const tiedDistinctAward = {
                playerId: 'p1',
                playerIds: ['p1', 'p2'],
                targetPlayerId: 'p5',
                value: 3,
                total: 3,
                rate: 100,
                pairs: [
                    { voterId: 'p1', targetPlayerId: 'p5' },
                    { voterId: 'p2', targetPlayerId: 'p4' }
                ]
            };

            expect(formatAccoladeStat('secretAdmirer', tiedDistinctAward, {}, 'en', players, 'p1')).toBe('→ Evan · 3/3');
            expect(formatAccoladeStat('secretAdmirer', tiedDistinctAward, {}, 'en', players, 'p2')).toBe('→ Diana · 3/3');
            expect(formatAccoladeStat('secretAdmirer', tiedDistinctAward, {}, 'en', players, null)).toBe('3/3 (100%)');

            const tiedSameTargetAward = {
                ...tiedDistinctAward,
                pairs: [
                    { voterId: 'p1', targetPlayerId: 'p5' },
                    { voterId: 'p2', targetPlayerId: 'p5' }
                ]
            };
            expect(formatAccoladeStat('secretAdmirer', tiedSameTargetAward, {}, 'en', players, null)).toBe('→ Evan · 3/3');
        });
    });
});
