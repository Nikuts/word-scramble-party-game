/**
 * @file Shared Finale Poster catalog, 2-tier smart fallback selector, and retro-arcade palette helpers.
 */

import { normalizeFinaleMode } from './finalRoundModes.js';

export const POSTER_MODE_PALETTES = Object.freeze({
    movie: { accent: '#FF00A8', secondary: '#00CFFD' },
    product: { accent: '#FACC15', secondary: '#FF2A85' },
    news: { accent: '#FB7185', secondary: '#38BDF8' }
});

export const FALLBACK_POSTER_CATALOG = Object.freeze({
    movie: ['movie_action', 'movie_comedy', 'movie_horror', 'movie_scifi'],
    product: ['product_box', 'product_chaos', 'product_gadget', 'product_lifestyle'],
    news: ['news_arena', 'news_city', 'news_desk', 'news_science']
});

const ALL_FALLBACK_POSTER_IDS = new Set(
    Object.values(FALLBACK_POSTER_CATALOG).flat()
);

/**
 * Bilingual (EN + UA) keyword/stem lists for Tier 2 deterministic fallback matching.
 */
const FALLBACK_POSTER_KEYWORDS = Object.freeze({
    movie_action: [
        'action', 'thriller', 'heist', 'spy', 'battle', 'war', 'fight', 'chase',
        'sword', 'viking', 'explosion', 'ninja', 'crime', 'stunt', 'hero', 'boss',
        'mission', 'agent', 'pirate', 'knight', 'gun', 'rescue', 'revenge', 'rage',
        'бойовик', 'екшн', 'трилер', 'шпигун', 'битва', 'вікінг', 'погоня', 'вибух',
        'пограбування', 'бій', 'супергерой', 'меч', 'мечі', 'пірат', 'лицар', 'агент', 'місія', 'помст'
    ],
    movie_comedy: [
        'comedy', 'romcom', 'romance', 'love', 'wedding', 'family', 'sitcom', 'musical',
        'school', 'office', 'party', 'drama', 'friend', 'cat', 'dog', 'grandma',
        'cooking', 'holiday', 'vacation', 'neighbor', 'roommate', 'bakery',
        'комедія', 'ромком', 'романт', 'кохан', 'весілл', 'сімей', 'родин', 'офіс', 'вечірк',
        'драма', 'кумед', 'кіт', 'кота', 'собак', 'бабус', 'школа', 'мюзикл', 'друзі', 'друзів', 'дружб', 'сусід', 'відпуст'
    ],
    movie_horror: [
        'horror', 'scary', 'ghost', 'zombie', 'vampire', 'monster', 'cursed', 'haunted',
        'demon', 'dark', 'mystery', 'murder', 'slasher', 'witch', 'creepy', 'survival',
        'graveyard', 'skeleton', 'nightmare', 'basement', 'cult', 'blood', 'shadow',
        'жах', 'жахи', 'жахів', 'хорор', 'містик', 'привид', 'зомбі', 'вампір', 'монстр', 'проклят',
        'демон', 'відьм', 'темн', 'убивств', 'маніяк', 'кладовищ', 'кошмар', 'скелет', 'страх'
    ],
    movie_scifi: [
        'sci-fi', 'scifi', 'space', 'alien', 'robot', 'cyber', 'future', 'time',
        'laser', 'planet', 'galaxy', 'portal', 'clone', 'ai', 'mutant', 'fantasy',
        'magic', 'wizard', 'dragon', 'mech', 'spaceship', 'multiverse', 'android', 'orbit',
        'фантастик', 'космос', 'прибул', 'робот', 'кібер', 'майбутн', 'час', 'лазер',
        'планет', 'галактик', 'портал', 'фентезі', 'маг', 'маги', 'магія', 'магії', 'дракон', 'андроїд', 'всесвіт'
    ],
    product_gadget: [
        'gadget', 'tech', 'smart', 'app', 'ai', 'robot', 'laser', 'phone', 'drone',
        'bluetooth', 'wifi', 'electric', 'cyber', '3000', 'turbo', 'ultra', 'device',
        'watch', 'scanner', 'machine', 'toaster', 'button', 'charger', 'sensor', 'helmet',
        'гаджет', 'смарт', 'робот', 'технік', 'техно', 'дрон', 'дрони', 'лазер', 'телефон', 'прилад',
        'пристрій', 'тостер', 'машина', 'електрон', 'вайфай', 'сканер', 'турбо', 'зарядк'
    ],
    product_chaos: [
        'chaos', 'cursed', 'danger', 'fire', 'explode', 'alarm', 'panic', 'toxic',
        'scream', 'rage', 'disaster', 'fail', 'trap', 'prank', 'weapon', 'mutant',
        'shredder', 'catapult', 'slime', 'acid', 'hazard', 'destroy', 'nuclear', 'emergency',
        'хаос', 'хаосу', 'проклят', 'небезпек', 'вогонь', 'вибух', 'панік', 'крик', 'катастроф',
        'пастк', 'пранк', 'токсич', 'зброя', 'зброй', 'тривог', 'аварі', 'слиз', 'знищ'
    ],
    product_lifestyle: [
        'beauty', 'cream', 'soap', 'pillow', 'bed', 'sleep', 'fitness', 'yoga', 'diet',
        'tea', 'coffee', 'kitchen', 'fashion', 'perfume', 'spa', 'cozy', 'chair',
        'blanket', 'mood', 'wellness', 'pet', 'toothbrush', 'shampoo', 'snack', 'sauce',
        'краса', 'крем', 'мило', 'подушк', 'сон', 'сну', 'фітнес', 'дієта', 'дієти', 'чай', 'чаю', 'кава', 'кави',
        'кухня', 'кухон', 'мода', 'модни', 'парфум', 'затиш', 'крісл', 'ковдр', 'домашн', 'шампунь', 'соус', 'соуси'
    ],
    product_box: [
        'box', 'kit', 'pack', 'bundle', 'subscription', 'delivery', 'mystery', 'deal',
        'sale', 'tv', 'infomercial', 'bargain', 'starter', 'combo', 'set', 'parcel',
        'crate', 'package', 'warranty', 'refund', 'discount',
        'набір', 'коробк', 'комплект', 'підписк', 'доставк', 'акція', 'акції', 'акцій', 'телемагазин',
        'розпродаж', 'сюрприз', 'посилк', 'пакунок', 'знижк', 'гаранті'
    ],
    news_arena: [
        'sport', 'match', 'cup', 'stadium', 'olympic', 'concert', 'star', 'celebrity',
        'award', 'festival', 'music', 'crowd', 'show', 'race', 'champion', 'fan',
        'golf', 'soccer', 'football', 'tennis', 'marathon', 'band', 'tour', 'dj',
        'спорт', 'матч', 'стадіон', 'олімп', 'концерт', 'зірка', 'зірки', 'зірок', 'шоу', 'фестивал',
        'чемпіон', 'перегон', 'музик', 'нагород', 'кубок', 'турнір', 'гурт', 'гурту', 'фанат'
    ],
    news_city: [
        'city', 'mayor', 'traffic', 'street', 'subway', 'metro', 'bridge', 'park',
        'police', 'town', 'neighbor', 'riot', 'parade', 'protest', 'raccoon', 'pigeon',
        'cat', 'bus', 'downtown', 'pothole', 'bakery', 'duck', 'squirrel', 'scooter',
        'місто', 'міста', 'місті', 'мер', 'мера', 'меру', 'трафік', 'вулиц', 'метро', 'парк', 'парку', 'поліц', 'сусід', 'парад',
        'протест', 'голуб', 'єнот', 'кіт', 'кота', 'автобус', 'затор', 'качка', 'качки', 'білка', 'білки', 'самокат'
    ],
    news_science: [
        'science', 'lab', 'nasa', 'space', 'alien', 'weather', 'storm', 'volcano',
        'climate', 'doctor', 'study', 'discovery', 'portal', 'dinosaur', 'experiment', 'moon',
        'asteroid', 'tornado', 'eclipse', 'ufo', 'quantum', 'robot', 'fossil', 'arctic',
        'наука', 'науки', 'науков', 'лабор', 'космос', 'погод', 'шторм', 'вулкан', 'клімат', 'вчени', 'вчені',
        'дослідж', 'відкритт', 'динозавр', 'експеримент', 'місяц', 'нло', 'торнадо', 'астероїд'
    ],
    news_desk: [
        'breaking', 'politics', 'economy', 'tax', 'budget', 'bank', 'market', 'law',
        'minister', 'president', 'election', 'scandal', 'official', 'report', 'press', 'briefing',
        'crypto', 'court', 'senate', 'parliament', 'summit', 'bill', 'fine', 'strike',
        'політик', 'економік', 'подат', 'бюджет', 'банк', 'банку', 'закон', 'міністр', 'президент',
        'вибор', 'скандал', 'офіційн', 'брифінг', 'термінов', 'суд', 'суду', 'парламент', 'страйк'
    ]
});

/**
 * Normalizes a hex color into #RRGGBB or returns the provided fallback.
 * @param {string} raw
 * @param {string} [fallback='#00CFFD']
 * @returns {string}
 */
export function sanitizeHexColor(raw, fallback = '#00CFFD') {
    if (typeof raw !== 'string') return fallback;
    const trimmed = raw.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toUpperCase();
    if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
        const [, r, g, b] = trimmed;
        return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
    }
    return fallback;
}

/**
 * Returns the 4 curated fallback poster art IDs for the given Finale mode.
 * @param {'movie'|'product'|'news'|string} [finaleMode='movie']
 * @returns {readonly string[]}
 */
export function getFallbackPosterIdsForMode(finaleMode = 'movie') {
    const mode = normalizeFinaleMode(finaleMode);
    return FALLBACK_POSTER_CATALOG[mode] || FALLBACK_POSTER_CATALOG.movie;
}

/**
 * Resolves a fallback poster art ID to its static .webp path under /images/posters/.
 * @param {string} artId
 * @returns {string}
 */
export function getFallbackPosterImageUrl(artId) {
    const clean = String(artId || '').trim().toLowerCase();
    const validId = ALL_FALLBACK_POSTER_IDS.has(clean) ? clean : 'movie_action';
    return `/images/posters/${validId}.webp`;
}

/**
 * Returns localized default stamp, critic quote, and neon palette colors for a Finale mode.
 * @param {'movie'|'product'|'news'|string} [finaleMode='movie']
 * @param {string} [language='en']
 * @returns {{ stamp: string, critic: string, accent: string, secondary: string }}
 */
export function getDefaultPosterCopy(finaleMode = 'movie', language = 'en') {
    const mode = normalizeFinaleMode(finaleMode);
    const isUkrainian = language === 'ua' || language === 'uk' || language === 'Ukrainian';
    const palette = POSTER_MODE_PALETTES[mode] || POSTER_MODE_PALETTES.movie;

    if (mode === 'product') {
        return {
            stamp: isUkrainian ? 'ХІТ ПРОДАЖІВ' : 'AS SEEN ON TV',
            critic: isUkrainian ? '★☆☆☆☆ · Перевірений хаос' : '★☆☆☆☆ · Verified Chaos Buy',
            accent: palette.accent,
            secondary: palette.secondary
        };
    }
    if (mode === 'news') {
        return {
            stamp: isUkrainian ? 'НАЖИВО' : 'BREAKING LIVE',
            critic: isUkrainian ? 'КАНАЛ 9 · ЕКСТРЕНЕ ВКЛЮЧЕННЯ' : 'CHANNEL 9 · LIVE WIRE',
            accent: palette.accent,
            secondary: palette.secondary
        };
    }
    return {
        stamp: isUkrainian ? 'ПРЕМʼЄРА' : 'CERTIFIED CHAOS',
        critic: isUkrainian ? '4.9★ · "Кінокритики у захваті"' : '4.9★ · "Utterly Unhinged Cinema"',
        accent: palette.accent,
        secondary: palette.secondary
    };
}

function stableStringHash(str) {
    let hash = 2166136261;
    for (let i = 0; i < str.length; i++) {
        hash ^= str.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
}

function tokenizeText(raw) {
    return String(raw || '').toLowerCase().match(/[\p{L}\p{N}-]+/gu) || [];
}

function matchesKeyword(tokens, kw) {
    if (kw.length <= 4) {
        return tokens.some(token => token === kw);
    }
    return tokens.some(token => token === kw || token.startsWith(kw));
}

/**
 * Tier 2 deterministic bilingual (EN + UA) keyword matcher with anti-repeat tie-breaking.
 * Short keywords (<= 4 chars) match whole word tokens only; longer stems match word prefixes.
 * @param {{ finaleMode?: string, genre?: string, premise?: string, title?: string, tagline?: string }} [highlight={}]
 * @param {string | null} [lastUsedArtId=null]
 * @returns {string}
 */
export function selectFallbackPosterArtId(highlight = {}, lastUsedArtId = null) {
    const mode = normalizeFinaleMode(highlight?.finaleMode);
    const candidates = getFallbackPosterIdsForMode(mode);

    const genreTokens = tokenizeText(highlight?.genre);
    const bodyTokens = tokenizeText(
        [highlight?.premise, highlight?.title, highlight?.tagline]
            .filter(Boolean)
            .join(' ')
    );

    const scores = new Map();
    let bestScore = -1;

    for (const id of candidates) {
        const keywords = FALLBACK_POSTER_KEYWORDS[id] || [];
        let score = 0;
        for (const kw of keywords) {
            if (genreTokens.length > 0 && matchesKeyword(genreTokens, kw)) score += 2;
            if (bodyTokens.length > 0 && matchesKeyword(bodyTokens, kw)) score += 1;
        }
        scores.set(id, score);
        if (score > bestScore) bestScore = score;
    }

    let tied = candidates.filter(id => scores.get(id) === bestScore);
    if (tied.length > 1 && lastUsedArtId) {
        const filtered = tied.filter(id => id !== lastUsedArtId);
        if (filtered.length > 0) tied = filtered;
    }

    if (tied.length === 1) return tied[0];

    const hashSeed = `${mode}|${highlight?.genre || ''}|${highlight?.title || ''}`;
    return tied[stableStringHash(hashSeed) % tied.length];
}

/**
 * 2-tier smart fallback selector:
 * - Tier 1: Honors the AI-picked `fallbackArtId` when valid for the active `finaleMode`.
 * - Tier 2: Falls back to deterministic bilingual keyword matching (`selectFallbackPosterArtId`).
 * @param {string | null | undefined} aiArtId
 * @param {{ finaleMode?: string, genre?: string, premise?: string, title?: string, tagline?: string }} [highlight={}]
 * @param {string | null} [lastUsedArtId=null]
 * @returns {string}
 */
export function resolveFallbackPosterArtId(aiArtId, highlight = {}, lastUsedArtId = null) {
    const mode = normalizeFinaleMode(highlight?.finaleMode);
    const allowedIds = getFallbackPosterIdsForMode(mode);
    const normalizedAiId = String(aiArtId || '').trim().toLowerCase();

    if (normalizedAiId && allowedIds.includes(normalizedAiId)) {
        return normalizedAiId;
    }
    return selectFallbackPosterArtId(highlight, lastUsedArtId);
}

/**
 * Builds a clean, text-free retro-arcade art prompt for Flux when AI roast metadata is unavailable.
 * @param {{ finaleMode?: string, genre?: string, premise?: string, title?: string }} [highlight={}]
 * @returns {string}
 */
export function buildDeterministicPosterImagePrompt(highlight = {}) {
    const mode = normalizeFinaleMode(highlight?.finaleMode);
    const genre = String(highlight?.genre || '').trim().slice(0, 60);
    const subject = [highlight?.title, highlight?.premise]
        .map(v => String(v || '').trim())
        .filter(Boolean)
        .join(' - ')
        .slice(0, 140);

    const stylePrefix = mode === 'product'
        ? 'Retro 1990s neon arcade infomercial key art of an absurd chaotic invention:'
        : (mode === 'news'
            ? 'Retro 1990s synthwave breaking-news broadcast studio scene depicting:'
            : 'Retro 1990s neon arcade blockbuster movie key art illustration of:');

    const core = subject || genre || 'comedic party chaos';
    return `${stylePrefix} ${core}. Bold synthwave lighting, stylized vibrant colors, strictly no text, no letters, no words, no logos.`.slice(0, 260);
}
