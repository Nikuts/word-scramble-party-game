// game/fallback/index.js
import { FALLBACK_CONTENT_EN } from './en/index.js';
import { FALLBACK_CONTENT_UA } from './ua/index.js';
import { FALLBACK_WORDS } from './words.js';
import {
    FALLBACK_FINAL_ROUND_PROMPTS,
    FALLBACK_FINAL_ROUND_PRODUCT_PROMPTS,
    FALLBACK_FINAL_ROUND_NEWS_PROMPTS,
    FALLBACK_FINAL_ROUND_PROMPTS_BY_MODE
} from './finalRoundPrompts.js';
import { normalizeFinaleMode, isFinalPromptUsed } from '../../shared/finalRoundModes.js';

export const FALLBACK_CONTENT = {
    en: FALLBACK_CONTENT_EN,
    uk: FALLBACK_CONTENT_UA,
    ua: FALLBACK_CONTENT_UA
};

export {
    FALLBACK_WORDS,
    FALLBACK_FINAL_ROUND_PROMPTS,
    FALLBACK_FINAL_ROUND_PRODUCT_PROMPTS,
    FALLBACK_FINAL_ROUND_NEWS_PROMPTS,
    FALLBACK_FINAL_ROUND_PROMPTS_BY_MODE
};

/**
 * Retrieves shuffled fallback prompts for final round battles (`movie`, `product`, or `news`),
 * prioritizing prompts that have not yet been used across games.
 * @param {'en' | 'ua' | 'uk'} language
 * @param {number} count
 * @param {Array<string> | Set<string>} usedPrompts Keys formatted as `${genre}:${premise}`
 * @param {'movie' | 'product' | 'news'} [mode='movie']
 * @returns {Array<{genre: string, premise: string}>}
 */
export function getFallbackFinalRoundPrompts(language = 'en', count = 4, usedPrompts = [], mode = 'movie') {
    const langKey = (language === 'ua' || language === 'uk' || language === 'Ukrainian') ? 'uk' : 'en';
    const activeMode = normalizeFinaleMode(mode);
    const modePool = FALLBACK_FINAL_ROUND_PROMPTS_BY_MODE[activeMode] || FALLBACK_FINAL_ROUND_PROMPTS;
    const pool = modePool[langKey] || modePool.en;
    const usedSet = usedPrompts instanceof Set ? usedPrompts : new Set(usedPrompts || []);

    // Fisher-Yates shuffle
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    const unseen = shuffled.filter(p => !isFinalPromptUsed(usedSet, activeMode, p.genre, p.premise));
    const seen = shuffled.filter(p => isFinalPromptUsed(usedSet, activeMode, p.genre, p.premise));
    const orderedPool = unseen.length > 0 ? [...unseen, ...seen] : shuffled;

    // If more prompts requested than available, cycle through
    const results = [];
    for (let i = 0; i < count; i++) {
        results.push(orderedPool[i % orderedPool.length]);
    }
    return results;
}
