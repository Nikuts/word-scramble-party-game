/**
 * @file Shared language-agnostic text tokenization, lexical word extraction, and answer formatting helpers
 * used across both server services/validators and Svelte frontend views.
 */
import { TIMEOUT_ANSWER_PLACEHOLDER } from './config.js';

const TOKENIZER_REGEX = /[\p{L}\p{N}'’`ʼ-]+|_{3,}|[.,!?;:()"-]/gu;
const EDGE_PUNCTUATION_REGEX = /^[.,!?;:—–"()\[\]{}-]+|[.,!?;:—–"()\[\]{}-]+$/gu;
const LEXICAL_WORD_REGEX = /^[\p{L}\p{N}'’`ʼ-]+$/u;

/**
 * Tokenizes text into words, blanks (`___`), and standalone punctuation marks.
 * Supports Unicode Latin and Cyrillic scripts including Ukrainian apostrophes and hyphens.
 * @param {string} text
 * @returns {string[]}
 */
export function tokenizeText(text) {
    if (!text || typeof text !== 'string') return [];
    return text.match(TOKENIZER_REGEX) || [];
}

/**
 * Strips leading/trailing punctuation and returns the clean lexical word if valid, otherwise `''`.
 * @param {string} rawToken
 * @returns {string}
 */
export function cleanWordToken(rawToken) {
    if (!rawToken || typeof rawToken !== 'string') return '';
    const cleaned = rawToken.replace(EDGE_PUNCTUATION_REGEX, '').trim();
    if (cleaned && LEXICAL_WORD_REGEX.test(cleaned)) {
        return cleaned;
    }
    return '';
}

/**
 * Extracts only clean lexical words (excluding standalone punctuation and `___` blanks).
 * @param {string} text
 * @returns {string[]}
 */
export function extractCleanWords(text) {
    if (!text || typeof text !== 'string') return [];
    const words = [];
    for (const tok of tokenizeText(text)) {
        const cleaned = cleanWordToken(tok);
        if (cleaned) words.push(cleaned);
    }
    return words;
}

/**
 * Formats answer text with clean typographic spacing before punctuation marks.
 * @param {string} text
 * @returns {string}
 */
export function formatAnswerText(text) {
    if (!text || typeof text !== 'string') return text || '';
    return text
        .replace(/\s+([.,!?:;…])/gu, '$1')
        .replace(/(^|\s)(["'“‘(\[])\s+/gu, '$1$2')
        .replace(/\s+(["'”’)\],.:;!?…])(\s|$|[.,!?:;…])/gu, '$1$2')
        .trim();
}

/**
 * Formats a battle answer (single-line string or Round 3 `{ title, tagline }` object) for display,
 * normalizing timeout sentinels and empty answers consistently.
 * @param {string | { title?: string, tagline?: string } | null | undefined} ans
 * @param {{ timeoutLabel?: string, noAnswerLabel?: string }} [labels]
 * @returns {{ type: 'single', text: string, timedOut: boolean } | { type: 'multi', title: string, tagline: string, titleTimedOut: boolean, taglineTimedOut: boolean }}
 */
export function formatBattleAnswerDisplay(ans, { timeoutLabel = '[TIMED OUT]', noAnswerLabel = '...' } = {}) {
    if (ans && typeof ans === 'object') {
        const rawTitle = typeof ans.title === 'string' ? ans.title.trim() : '';
        const rawTagline = typeof ans.tagline === 'string' ? ans.tagline.trim() : '';
        if (rawTitle || rawTagline) {
            const titleTimedOut = !rawTitle || rawTitle === TIMEOUT_ANSWER_PLACEHOLDER;
            const taglineTimedOut = !rawTagline || rawTagline === TIMEOUT_ANSWER_PLACEHOLDER;
            return {
                type: 'multi',
                title: rawTitle === TIMEOUT_ANSWER_PLACEHOLDER ? timeoutLabel : (rawTitle || '...'),
                tagline: (rawTagline === TIMEOUT_ANSWER_PLACEHOLDER || rawTagline === '') ? '...' : rawTagline,
                titleTimedOut,
                taglineTimedOut
            };
        }
    }

    if (ans === TIMEOUT_ANSWER_PLACEHOLDER) {
        return { type: 'single', text: timeoutLabel, timedOut: true };
    }
    if (!ans) {
        return { type: 'single', text: noAnswerLabel, timedOut: false };
    }
    return { type: 'single', text: String(ans), timedOut: false };
}

/**
 * Formats a battle answer into ready-to-render single-line or two-line text for Voting/Reveal/History cards.
 * @param {string | { title?: string, tagline?: string } | null | undefined} ans
 * @param {{ finaleMeta?: object | null, dict?: object, defaultTimeoutText?: string }} [options]
 * @returns {string}
 */
export function formatBattleAnswerText(ans, { finaleMeta = null, dict = {}, defaultTimeoutText = 'No answer submitted' } = {}) {
    const noAnswerText = `(${dict?.noAnswerSubmitted || defaultTimeoutText})`;
    const formatted = formatBattleAnswerDisplay(ans, {
        timeoutLabel: noAnswerText,
        noAnswerLabel: noAnswerText
    });
    if (formatted.type === 'multi') {
        const l1 = finaleMeta?.line1ShortLabel || (dict?.title || 'Title');
        const l2 = finaleMeta?.line2ShortLabel || (dict?.tagline || 'Tagline');
        return `${l1}: ${formatted.title}\n${l2}: ${formatted.tagline}`;
    }
    return formatted.text;
}

const AUTHOR_PALETTE_HEX = [
    '#67e8f9', // cyan-300
    '#f9a8d4', // pink-300
    '#6ee7b7', // emerald-300
    '#fcd34d', // amber-300
    '#d8b4fe'  // purple-300
];

/**
 * Maps an annotated word's authorIndex to its highlight hex color (neutral white for bank/connector/punctuation).
 * @param {number} authorIndex
 * @returns {string}
 */
export function getWordAuthorHex(authorIndex) {
    if (typeof authorIndex !== 'number' || authorIndex < 0) {
        return '#f1f5f9';
    }
    return AUTHOR_PALETTE_HEX[authorIndex % AUTHOR_PALETTE_HEX.length];
}
