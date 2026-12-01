import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    FINAL_ROUND_MODES,
    normalizeFinaleMode,
    resolveBattleFinaleMode,
    selectNextFinalRoundMode,
    getFinaleModeMeta,
    formatUsedFinalPromptKey,
    getAvoidFinalPromptsForMode
} from '../shared/finalRoundModes.js';
import { ensureFinalRoundMode, commitFinalRoundMode, prefetchNextRoundData } from '../game/services/roundService.js';
import { generateBattleSchedule } from '../game/services/battleService.js';
import { resetGameForRestart } from '../game/services/gameService.js';
import { getSanitizedGameState } from '../game/helpers.js';
import { UI_TEXT } from '../src/ui_text.js';

describe('Round 3 Rotating Finale Modes', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it('cycles through all 3 finale modes without repeat across consecutive games and never repeats Game 3 on Game 4', () => {
        // Test across multiple deterministic RNG sequences
        for (const fixedRoll of [0, 0.49, 0.99]) {
            const rng = () => fixedRoll;
            let usedModes = [];
            let lastMode = null;
            const seenInCycle = [];

            for (let g = 0; g < 3; g++) {
                const res = selectNextFinalRoundMode(usedModes, lastMode, rng);
                expect(FINAL_ROUND_MODES).toContain(res.mode);
                if (lastMode) expect(res.mode).not.toBe(lastMode);
                expect(seenInCycle).not.toContain(res.mode);
                seenInCycle.push(res.mode);
                usedModes = res.usedModes;
                lastMode = res.mode;
            }

            expect(new Set(seenInCycle).size).toBe(3);

            // Game 4 resets cycle while still excluding Game 3's mode
            const game4 = selectNextFinalRoundMode(usedModes, lastMode, rng);
            expect(FINAL_ROUND_MODES).toContain(game4.mode);
            expect(game4.mode).not.toBe(lastMode);
            expect(game4.usedModes).toEqual([game4.mode]);
        }
    });

    it('does not burn unplayed finale modes if reset before Round 3, and preserves committed modes across resetGameForRestart', () => {
        const game = {
            id: 'TEST',
            players: [{ id: 'p1', name: 'Alice', avatar: '🦊', isHost: true, socketId: 's1', score: 1000 }],
            language: 'en'
        };

        // Round 2 prefetch locks finalRoundMode without committing history yet
        const prefetchedMode = ensureFinalRoundMode(game, () => 0);
        expect(FINAL_ROUND_MODES).toContain(prefetchedMode);
        expect(game.lastFinalRoundMode).toBeUndefined();
        expect(game.usedFinalRoundModes).toBeUndefined();

        // Aborting/restarting before Round 3 must NOT mark prefetchedMode as already played
        resetGameForRestart(game);
        expect(game.finalRoundMode).toBeNull();
        expect(game.lastFinalRoundMode).toBeNull();
        expect(game.usedFinalRoundModes).toEqual([]);

        // Reaching Round 3 commits the mode to history
        const mode1 = commitFinalRoundMode(game, () => 0);
        expect(mode1).toBe(prefetchedMode);

        resetGameForRestart(game);
        expect(game.finalRoundMode).toBeNull();
        expect(game.lastFinalRoundMode).toBe(mode1);
        expect(game.usedFinalRoundModes).toEqual([mode1]);

        const mode2 = commitFinalRoundMode(game, () => 0);
        expect(mode2).not.toBe(mode1);

        resetGameForRestart(game);
        const mode3 = commitFinalRoundMode(game, () => 0);
        expect(new Set([mode1, mode2, mode3]).size).toBe(3);

        // 4th game must still not repeat mode3
        resetGameForRestart(game);
        const mode4 = commitFinalRoundMode(game, () => 0);
        expect(mode4).not.toBe(mode3);
    });

    it('locks finalRoundMode before Round 3 prefetch so schedule and sanitized state stay consistent', async () => {
        const game = {
            id: 'PREF',
            currentRound: 2,
            theme: 'Chaos',
            language: 'en',
            geminiApiErrorCount: 3, // skip network AI call while testing ensureFinalRoundMode lock
            players: [
                { id: 'p1', name: 'A', socketId: 's1' },
                { id: 'p2', name: 'B', socketId: 's2' },
                { id: 'p3', name: 'C', socketId: 's3' }
            ]
        };

        const locked = ensureFinalRoundMode(game, () => 0.5);
        expect(FINAL_ROUND_MODES).toContain(locked);

        // Even with geminiApiErrorCount < 3, calling prefetchNextRoundData without pre-locking locks game.finalRoundMode immediately
        const game2 = { ...game, id: 'PREF2', finalRoundMode: null, geminiApiErrorCount: 0, gameInstanceId: 1 };
        prefetchNextRoundData(game2);
        expect(FINAL_ROUND_MODES).toContain(game2.finalRoundMode);
        expect(game2.lastFinalRoundMode).toBeUndefined(); // not committed until Round 3 starts

        const sanitized = getSanitizedGameState(game2, { role: 'hostDisplay' });
        expect(sanitized.finalRoundMode).toBe(game2.finalRoundMode);

        await Promise.allSettled([game2.prefetchedRoundPromise, game2.prefetchedFinalRoundPromise].filter(Boolean));
    });

    it('scopes avoidPrompts strictly by finale mode without cross-mode bleed', () => {
        const mixedHistory = [
            'Legacy Sci-Fi:Legacy movie premise',
            formatUsedFinalPromptKey('movie', 'Noir', 'A detective chases a toaster.'),
            formatUsedFinalPromptKey('product', 'Kitchen Curse', 'A smart fork that judges pasta.'),
            formatUsedFinalPromptKey('news', 'LOCAL ALERT', 'Cats seize city hall.')
        ];

        expect(getAvoidFinalPromptsForMode(mixedHistory, 'product')).toEqual([
            'Kitchen Curse:A smart fork that judges pasta.'
        ]);
        expect(getAvoidFinalPromptsForMode(mixedHistory, 'news')).toEqual([
            'LOCAL ALERT:Cats seize city hall.'
        ]);
        expect(getAvoidFinalPromptsForMode(mixedHistory, 'movie')).toEqual([
            'Legacy Sci-Fi:Legacy movie premise',
            'Noir:A detective chases a toaster.'
        ]);
    });

    it('populates formatConfig.finaleMode, lines, and battle.finaleMode in generateBattleSchedule', () => {
        for (const mode of FINAL_ROUND_MODES) {
            const game = {
                id: `SCH_${mode}`,
                currentRound: 3,
                finalRoundMode: mode,
                players: [
                    { id: 'p1', name: 'A', socketId: 's1' },
                    { id: 'p2', name: 'B', socketId: 's2' },
                    { id: 'p3', name: 'C', socketId: 's3' }
                ],
                playerAnswers: { p1: {}, p2: {}, p3: {} }
            };

            generateBattleSchedule(game, [
                { genre: 'Badge 1', premise: 'Funny premise one with vivid nouns.' },
                { genre: 'Badge 2', premise: 'Funny premise two with vivid verbs.' },
                { genre: 'Badge 3', premise: 'Funny premise three with absurd cats.' }
            ], true);

            expect(game.battleSchedule.length).toBeGreaterThan(0);
            for (const battle of game.battleSchedule) {
                expect(battle.finaleMode).toBe(mode);
                expect(battle.formatConfig.formatType).toBe('multi_line');
                expect(battle.formatConfig.finaleMode).toBe(mode);
                expect(battle.formatConfig.lines).toHaveLength(2);
                expect(battle.formatConfig.lines[0].id).toBe('title');
                expect(battle.formatConfig.lines[1].id).toBe('tagline');
                expect(resolveBattleFinaleMode(battle)).toBe(mode);
            }
        }
    });

    it('provides localized EN and UA UI metadata for movie, product, and news modes', () => {
        expect(normalizeFinaleMode('invalid')).toBe('movie');
        expect(normalizeFinaleMode('PRODUCT')).toBe('product');

        const prodEn = getFinaleModeMeta('product', UI_TEXT.en);
        expect(prodEn.isProduct).toBe(true);
        expect(prodEn.line1Label).toBe('Product Name');
        expect(prodEn.line2Label).toBe('1-Star Review');

        const prodUa = getFinaleModeMeta('product', UI_TEXT.ua);
        expect(prodUa.line1Label).toBe('Назва товару');
        expect(prodUa.line2Label).toBe('Відгук на 1 зірку');

        const newsEn = getFinaleModeMeta('news', UI_TEXT.en);
        expect(newsEn.isNews).toBe(true);
        expect(newsEn.line1Label).toBe('Breaking Headline');
        expect(newsEn.line2Label).toBe('Eyewitness Quote');

        const newsUa = getFinaleModeMeta('news', UI_TEXT.ua);
        expect(newsUa.line1Label).toBe('Терміновий заголовок');
        expect(newsUa.line2Label).toBe('Коментар очевидця');
    });
});
