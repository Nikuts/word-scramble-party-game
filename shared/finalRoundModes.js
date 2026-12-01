/**
 * @file Shared Round 3 Grand Finale mode definitions, anti-repeat selector, and UI metadata helpers.
 */

export const FINAL_ROUND_MODES = Object.freeze(['movie', 'product', 'news']);

const FINAL_ROUND_MODE_SET = new Set(FINAL_ROUND_MODES);

const MODE_DEFINITIONS = {
    movie: {
        crestKey: 'finalBattleMovie',
        crestFallback: 'FINAL MOVIE BATTLE',
        promptHeaderKey: 'movieGenre',
        promptHeaderFallback: 'MOVIE GENRE',
        votingPromptHeaderKey: 'moviePitch',
        votingPromptHeaderFallback: 'MOVIE PREMISE',
        line1Key: 'movieTitle',
        line1Fallback: 'Movie Title',
        line1ShortKey: 'title',
        line1ShortFallback: 'Title',
        line2Key: 'movieTagline',
        line2Fallback: 'Tagline',
        line2ShortKey: 'tagline',
        line2ShortFallback: 'Tagline',
        line1PlaceholderKey: 'movieTitlePlaceholder',
        line1PlaceholderFallback: 'Tap words to assemble title',
        line2PlaceholderKey: 'movieTaglinePlaceholder',
        line2PlaceholderFallback: 'Tap words to assemble tagline',
        getReadyTitleKey: 'finaleGetReadyTitleMovie',
        getReadyTitleFallback: 'LIGHTS, CAMERA, CHAOS!',
        getReadySubtitleKey: 'finaleGetReadyDescMovie',
        getReadySubtitleFallback: 'Pitch a blockbuster Movie Title and Tagline using opponents’ words!',
        getReadyFooterKey: 'finaleGetReadyFooterMovie',
        getReadyFooterFallback: 'MOVIE POSTER FINALE'
    },
    product: {
        crestKey: 'finalBattleProduct',
        crestFallback: 'CURSED PRODUCT PITCH',
        promptHeaderKey: 'productCategoryHeader',
        promptHeaderFallback: 'PRODUCT CATEGORY',
        votingPromptHeaderKey: 'productPremiseHeader',
        votingPromptHeaderFallback: 'CURSED PRODUCT',
        line1Key: 'productName',
        line1Fallback: 'Product Name',
        line1ShortKey: 'productNameShort',
        line1ShortFallback: 'Product',
        line2Key: 'productReview',
        line2Fallback: '1-Star Review',
        line2ShortKey: 'productReviewShort',
        line2ShortFallback: '1-Star Review',
        line1PlaceholderKey: 'productNamePlaceholder',
        line1PlaceholderFallback: 'Tap words to name this disaster',
        line2PlaceholderKey: 'productReviewPlaceholder',
        line2PlaceholderFallback: 'Tap words to write a 1-star review',
        getReadyTitleKey: 'finaleGetReadyTitleProduct',
        getReadyTitleFallback: 'AS SEEN ON TV FINALE!',
        getReadySubtitleKey: 'finaleGetReadyDescProduct',
        getReadySubtitleFallback: 'Name a cursed invention and write the funniest 1-Star Review!',
        getReadyFooterKey: 'finaleGetReadyFooterProduct',
        getReadyFooterFallback: 'CURSED PRODUCT PITCH'
    },
    news: {
        crestKey: 'finalBattleNews',
        crestFallback: 'BREAKING NEWS FINALE',
        promptHeaderKey: 'newsDeskHeader',
        promptHeaderFallback: 'LIVE BROADCAST',
        votingPromptHeaderKey: 'newsStoryHeader',
        votingPromptHeaderFallback: 'BREAKING STORY',
        line1Key: 'newsHeadline',
        line1Fallback: 'Breaking Headline',
        line1ShortKey: 'newsHeadlineShort',
        line1ShortFallback: 'Headline',
        line2Key: 'newsQuote',
        line2Fallback: 'Eyewitness Quote',
        line2ShortKey: 'newsQuoteShort',
        line2ShortFallback: 'Eyewitness',
        line1PlaceholderKey: 'newsHeadlinePlaceholder',
        line1PlaceholderFallback: 'Tap words for breaking headline',
        line2PlaceholderKey: 'newsQuotePlaceholder',
        line2PlaceholderFallback: 'Tap words for eyewitness quote',
        getReadyTitleKey: 'finaleGetReadyTitleNews',
        getReadyTitleFallback: 'BREAKING NEWS FINALE!',
        getReadySubtitleKey: 'finaleGetReadyDescNews',
        getReadySubtitleFallback: 'Deliver the Breaking Headline and a chaotic Eyewitness Quote live on air!',
        getReadyFooterKey: 'finaleGetReadyFooterNews',
        getReadyFooterFallback: 'LIVE NEWS BROADCAST'
    }
};

/**
 * Normalizes any candidate value into a supported Round 3 finale mode.
 * @param {string | null | undefined} mode
 * @returns {'movie' | 'product' | 'news'}
 */
export function normalizeFinaleMode(mode) {
    if (typeof mode === 'string') {
        const clean = mode.trim().toLowerCase();
        if (FINAL_ROUND_MODE_SET.has(clean)) {
            return clean;
        }
    }
    return 'movie';
}

/**
 * Resolves the active finale mode from a battle payload, raw mode string, or fallback mode.
 * @param {object | string | null | undefined} battleOrMode
 * @param {'movie' | 'product' | 'news'} [fallbackMode='movie']
 * @returns {'movie' | 'product' | 'news'}
 */
export function resolveBattleFinaleMode(battleOrMode, fallbackMode = 'movie') {
    if (typeof battleOrMode === 'string') {
        return normalizeFinaleMode(battleOrMode);
    }
    const raw = battleOrMode?.formatConfig?.finaleMode || battleOrMode?.finaleMode || fallbackMode;
    return normalizeFinaleMode(raw);
}

/**
 * Picks the next random Round 3 finale mode while cycling through all unplayed modes
 * and never repeating the immediately preceding game's finale mode across restarts.
 * @param {string[]} [usedModes=[]]
 * @param {string | null} [lastMode=null]
 * @param {() => number} [rng=Math.random]
 * @returns {{ mode: 'movie' | 'product' | 'news', usedModes: string[] }}
 */
export function selectNextFinalRoundMode(usedModes = [], lastMode = null, rng = Math.random) {
    const validUsed = [];
    if (Array.isArray(usedModes)) {
        for (const item of usedModes) {
            if (typeof item === 'string' && FINAL_ROUND_MODE_SET.has(item.trim().toLowerCase())) {
                const clean = item.trim().toLowerCase();
                if (!validUsed.includes(clean)) validUsed.push(clean);
            }
        }
    }

    const validLast = (typeof lastMode === 'string' && FINAL_ROUND_MODE_SET.has(lastMode.trim().toLowerCase()))
        ? lastMode.trim().toLowerCase()
        : null;

    const remaining = FINAL_ROUND_MODES.filter(m => !validUsed.includes(m));
    let candidates;
    let resetCycle = false;

    if (remaining.length === 0) {
        resetCycle = true;
        candidates = FINAL_ROUND_MODES.filter(m => m !== validLast);
        if (candidates.length === 0) candidates = [...FINAL_ROUND_MODES];
    } else {
        candidates = (remaining.length > 1 && validLast)
            ? remaining.filter(m => m !== validLast)
            : remaining;
    }

    const rawRoll = Number(typeof rng === 'function' ? rng() : Math.random());
    const clampedRoll = Number.isFinite(rawRoll) ? Math.min(0.999999999, Math.max(0, rawRoll)) : 0;
    const picked = candidates[Math.floor(clampedRoll * candidates.length)] || FINAL_ROUND_MODES[0];

    return {
        mode: picked,
        usedModes: resetCycle ? [picked] : [...validUsed, picked]
    };
}

/**
 * Builds localized UI metadata (headers, labels, placeholders, framing flags) for a Round 3 finale battle/mode.
 * @param {object | string | null | undefined} battleOrMode
 * @param {Record<string, any>} [dict={}]
 */
export function getFinaleModeMeta(battleOrMode, dict = {}) {
    const mode = resolveBattleFinaleMode(battleOrMode);
    const def = MODE_DEFINITIONS[mode] || MODE_DEFINITIONS.movie;
    const d = dict && typeof dict === 'object' ? dict : {};
    const formatLines = Array.isArray(battleOrMode?.formatConfig?.lines) ? battleOrMode.formatConfig.lines : [];

    const readText = (key, fallback) => {
        const value = d[key];
        return (typeof value === 'string' && value.trim()) ? value : fallback;
    };

    return {
        mode,
        isMovie: mode === 'movie',
        isProduct: mode === 'product',
        isNews: mode === 'news',
        crestLabel: readText(def.crestKey, def.crestFallback),
        promptHeaderLabel: readText(def.promptHeaderKey, def.promptHeaderFallback),
        votingPromptHeaderLabel: readText(def.votingPromptHeaderKey, def.votingPromptHeaderFallback),
        line1Label: readText(def.line1Key, formatLines[0]?.label || def.line1Fallback),
        line2Label: readText(def.line2Key, formatLines[1]?.label || def.line2Fallback),
        line1ShortLabel: readText(def.line1ShortKey, def.line1ShortFallback),
        line2ShortLabel: readText(def.line2ShortKey, def.line2ShortFallback),
        line1Placeholder: readText(def.line1PlaceholderKey, formatLines[0]?.placeholder || def.line1PlaceholderFallback),
        line2Placeholder: readText(def.line2PlaceholderKey, formatLines[1]?.placeholder || def.line2PlaceholderFallback),
        getReadyTitle: readText(def.getReadyTitleKey, def.getReadyTitleFallback),
        getReadySubtitle: readText(def.getReadySubtitleKey, def.getReadySubtitleFallback),
        getReadyFooter: readText(def.getReadyFooterKey, def.getReadyFooterFallback)
    };
}

/**
 * Formats a mode-scoped deduplication key for a Round 3 prompt.
 * @param {string} mode
 * @param {string} genre
 * @param {string} premise
 * @returns {string}
 */
export function formatUsedFinalPromptKey(mode, genre, premise) {
    return `${normalizeFinaleMode(mode)}::${genre || ''}:${premise || ''}`;
}

/**
 * Checks whether a Round 3 prompt has already been used (supporting both mode-scoped and legacy keys).
 * @param {Set<string>} usedSet
 * @param {string} mode
 * @param {string} genre
 * @param {string} premise
 * @returns {boolean}
 */
export function isFinalPromptUsed(usedSet, mode, genre, premise) {
    if (!usedSet || usedSet.size === 0) return false;
    const legacyKey = `${genre || ''}:${premise || ''}`;
    return usedSet.has(formatUsedFinalPromptKey(mode, genre, premise)) || usedSet.has(legacyKey);
}

/**
 * Extracts recent previously used Round 3 prompts strictly matching the active finale mode for AI avoidance.
 * @param {string[]} [usedFinalPrompts=[]]
 * @param {string} [mode='movie']
 * @param {number} [limit=12]
 * @returns {string[]}
 */
export function getAvoidFinalPromptsForMode(usedFinalPrompts = [], mode = 'movie', limit = 12) {
    if (!Array.isArray(usedFinalPrompts) || usedFinalPrompts.length === 0) return [];
    const activeMode = normalizeFinaleMode(mode);
    const prefix = `${activeMode}::`;
    const matches = [];
    for (const entry of usedFinalPrompts) {
        if (typeof entry !== 'string' || !entry) continue;
        if (entry.startsWith(prefix)) {
            matches.push(entry.slice(prefix.length));
        } else if (activeMode === 'movie' && !entry.includes('::')) {
            matches.push(entry);
        }
    }
    return matches.slice(-limit);
}
