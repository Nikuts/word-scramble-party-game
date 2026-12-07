/**
 * @file Shared SVG sanitization and deterministic retro-arcade poster theme helpers.
 */

const ALLOWED_SVG_TAGS = new Set([
    'g', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'path',
    'defs', 'lineargradient', 'radialgradient', 'stop'
]);

const CANONICAL_TAG_NAMES = {
    lineargradient: 'linearGradient',
    radialgradient: 'radialGradient'
};

const ALLOWED_SVG_ATTRS = new Set([
    'id', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry',
    'width', 'height', 'd', 'points', 'fill', 'stroke', 'stroke-width',
    'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'opacity',
    'fill-opacity', 'stroke-opacity', 'transform', 'offset', 'stop-color',
    'stop-opacity', 'gradientunits', 'gradienttransform'
]);

const CANONICAL_ATTR_NAMES = {
    gradientunits: 'gradientUnits',
    gradienttransform: 'gradientTransform'
};

const SELF_CLOSING_SVG_TAGS = new Set([
    'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'path', 'stop'
]);

const DANGEROUS_URL_REGEX = /(?:javascript:|data:|vbscript:|https?:|file:|\/\/)/i;
const SAFE_LOCAL_URL_REGEX = /^url\(\s*#[A-Za-z0-9_-]+\s*\)$/i;

export const POSTER_MODE_PALETTES = Object.freeze({
    movie: { accent: '#FF00A8', secondary: '#00CFFD' },
    product: { accent: '#FACC15', secondary: '#FF2A85' },
    news: { accent: '#FB7185', secondary: '#38BDF8' }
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
 * Returns deterministic geometric fallback SVG primitives (inner markup for viewBox="0 0 320 190")
 * when AI SVG generation fails sanitization or is unavailable.
 * @param {'movie'|'product'|'news'|string} [finaleMode='movie']
 * @returns {string}
 */
export function getFallbackPosterSvgScene(finaleMode = 'movie') {
    if (finaleMode === 'product') {
        return '<defs><linearGradient id="bgP" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1d0b24"/><stop offset="100%" stop-color="#090814"/></linearGradient><radialGradient id="glP" cx="0.5" cy="0.5" r="0.5"><stop offset="0%" stop-color="#facc15" stop-opacity="0.45"/><stop offset="100%" stop-color="#facc15" stop-opacity="0"/></radialGradient></defs>'
            + '<rect width="320" height="190" fill="url(#bgP)"/>'
            + '<circle cx="160" cy="95" r="76" fill="url(#glP)"/>'
            + '<polygon points="160,18 180,46 214,34 210,68 244,78 220,104 240,134 204,136 204,170 170,152 150,178 134,148 98,162 104,126 70,116 96,90 78,60 114,58 118,24 148,44" fill="none" stroke="#facc15" stroke-width="2" opacity="0.55"/>'
            + '<rect x="116" y="48" width="88" height="96" rx="10" fill="#131126" stroke="#00cffd" stroke-width="3"/>'
            + '<rect x="130" y="62" width="60" height="34" rx="4" fill="#090814" stroke="#ff2a85" stroke-width="2"/>'
            + '<circle cx="144" cy="116" r="10" fill="#facc15"/>'
            + '<circle cx="176" cy="116" r="10" fill="#ff2a85"/>'
            + '<path d="M98 154 L222 154" stroke="#00cffd" stroke-width="4" stroke-linecap="round"/>';
    }
    if (finaleMode === 'news') {
        return '<defs><linearGradient id="bgN" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#22081c"/><stop offset="100%" stop-color="#090814"/></linearGradient></defs>'
            + '<rect width="320" height="190" fill="url(#bgN)"/>'
            + '<line x1="0" y1="36" x2="320" y2="36" stroke="#fb7185" stroke-width="1.5" stroke-opacity="0.4"/>'
            + '<line x1="0" y1="154" x2="320" y2="154" stroke="#38bdf8" stroke-width="1.5" stroke-opacity="0.4"/>'
            + '<circle cx="160" cy="90" r="64" fill="none" stroke="#fb7185" stroke-width="2" stroke-dasharray="6 6"/>'
            + '<circle cx="160" cy="90" r="42" fill="none" stroke="#38bdf8" stroke-width="2" opacity="0.8"/>'
            + '<polygon points="108,142 212,142 228,170 92,170" fill="#131126" stroke="#fb7185" stroke-width="2.5"/>'
            + '<circle cx="160" cy="82" r="22" fill="#facc15" stroke="#ffffff" stroke-width="2"/>'
            + '<path d="M132 138 Q160 110 188 138" fill="#38bdf8" stroke="#ffffff" stroke-width="2"/>'
            + '<circle cx="48" cy="30" r="7" fill="#ef4444"/>'
            + '<rect x="24" y="150" width="272" height="18" rx="3" fill="#fb7185" fill-opacity="0.22" stroke="#fb7185" stroke-width="1.5"/>';
    }
    return '<defs><linearGradient id="bgM" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#170a2e"/><stop offset="65%" stop-color="#0a1636"/><stop offset="100%" stop-color="#090814"/></linearGradient><linearGradient id="sunM" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#facc15"/><stop offset="100%" stop-color="#ff00a8"/></linearGradient></defs>'
        + '<rect width="320" height="190" fill="url(#bgM)"/>'
        + '<circle cx="160" cy="96" r="56" fill="url(#sunM)" opacity="0.9"/>'
        + '<line x1="90" y1="96" x2="230" y2="96" stroke="#090814" stroke-width="4"/>'
        + '<line x1="96" y1="110" x2="224" y2="110" stroke="#090814" stroke-width="5"/>'
        + '<line x1="106" y1="124" x2="214" y2="124" stroke="#090814" stroke-width="6"/>'
        + '<path d="M0 146 L320 146 L320 190 L0 190 Z" fill="#090814"/>'
        + '<line x1="160" y1="146" x2="10" y2="190" stroke="#00cffd" stroke-width="2" opacity="0.75"/>'
        + '<line x1="160" y1="146" x2="90" y2="190" stroke="#00cffd" stroke-width="2" opacity="0.75"/>'
        + '<line x1="160" y1="146" x2="230" y2="190" stroke="#00cffd" stroke-width="2" opacity="0.75"/>'
        + '<line x1="160" y1="146" x2="310" y2="190" stroke="#00cffd" stroke-width="2" opacity="0.75"/>'
        + '<polygon points="160,44 176,78 214,82 184,104 194,140 160,120 126,140 136,104 106,82 144,78" fill="none" stroke="#ffffff" stroke-width="2.5"/>';
}

function escapeAttrValue(val) {
    return String(val)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function sanitizeAttributeValue(attrName, rawValue) {
    const val = String(rawValue || '').trim();
    if (!val || DANGEROUS_URL_REGEX.test(val) || /[<>]/.test(val)) {
        return null;
    }
    if (/url\s*\(/i.test(val)) {
        if (!SAFE_LOCAL_URL_REGEX.test(val)) return null;
    }
    if (attrName === 'id' && !/^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(val)) {
        return null;
    }
    return val;
}

/**
 * Strictly sanitizes AI-generated SVG inner primitives for viewBox="0 0 320 190".
 * Removes scripts, event handlers, external references, text/foreignObject/use elements,
 * and falls back to deterministic arcade geometry if the result is empty or invalid.
 * @param {string} rawSvg
 * @param {'movie'|'product'|'news'|string} [finaleMode='movie']
 * @returns {string}
 */
export function sanitizePosterSvgScene(rawSvg, finaleMode = 'movie') {
    if (typeof rawSvg !== 'string' || !rawSvg.trim() || rawSvg.length > 16000) {
        return getFallbackPosterSvgScene(finaleMode);
    }

    let cleaned = rawSvg
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<!\[CDATA\[[\s\S]*?\]\]>/gi, '')
        .replace(/<\?(?:xml|[\s\S])*?\?>/gi, '')
        .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
        // Strip outer <svg ...>...</svg> wrapper if the model included it
        .replace(/^\s*<svg\b[^>]*>/i, '')
        .replace(/<\/svg>\s*$/i, '')
        // Drop dangerous containers with their inner content
        .replace(/<(script|style|foreignObject|text|tspan|a|iframe|object|embed|image|use|animate[a-zA-Z]*|set|mpath)\b[\s\S]*?<\/\1>/gi, '')
        .replace(/<(script|style|foreignObject|text|tspan|a|iframe|object|embed|image|use|animate[a-zA-Z]*|set|mpath)\b[^>]*\/?>/gi, '');

    const outTokens = [];
    const stack = [];
    let visualPrimitiveCount = 0;

    const tagRegex = /<\s*(\/?)\s*([A-Za-z][A-Za-z0-9:-]*)([^>]*?)\s*(\/?)\s*>/g;
    let match;
    while ((match = tagRegex.exec(cleaned)) !== null) {
        const isClosing = match[1] === '/';
        const rawTag = match[2];
        const lowerTag = rawTag.toLowerCase();
        const rawAttrBlob = match[3] || '';
        const isSelfClosing = match[4] === '/' || (!isClosing && SELF_CLOSING_SVG_TAGS.has(lowerTag));

        if (!ALLOWED_SVG_TAGS.has(lowerTag)) continue;
        const canonicalTag = CANONICAL_TAG_NAMES[lowerTag] || lowerTag;

        if (isClosing) {
            const topIdx = stack.lastIndexOf(canonicalTag);
            if (topIdx !== -1) {
                while (stack.length > topIdx) {
                    const popped = stack.pop();
                    outTokens.push(`</${popped}>`);
                }
            }
            continue;
        }

        const safeAttrs = [];
        const attrRegex = /([A-Za-z_:][A-Za-z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
        let attrMatch;
        while ((attrMatch = attrRegex.exec(rawAttrBlob)) !== null) {
            const rawName = attrMatch[1];
            const lowerName = rawName.toLowerCase();
            if (lowerName.startsWith('on') || !ALLOWED_SVG_ATTRS.has(lowerName)) continue;
            const rawVal = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? '';
            const safeVal = sanitizeAttributeValue(lowerName, rawVal);
            if (safeVal === null) continue;
            const canonicalAttr = CANONICAL_ATTR_NAMES[lowerName] || lowerName;
            safeAttrs.push(`${canonicalAttr}="${escapeAttrValue(safeVal)}"`);
        }

        if (['rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'path'].includes(canonicalTag)) {
            visualPrimitiveCount++;
        }

        const attrStr = safeAttrs.length > 0 ? ` ${safeAttrs.join(' ')}` : '';
        if (isSelfClosing) {
            outTokens.push(`<${canonicalTag}${attrStr}/>`);
        } else {
            stack.push(canonicalTag);
            outTokens.push(`<${canonicalTag}${attrStr}>`);
        }
    }

    while (stack.length > 0) {
        outTokens.push(`</${stack.pop()}>`);
    }

    const result = outTokens.join('');
    if (!result || result.length > 8000 || visualPrimitiveCount < 2) {
        return getFallbackPosterSvgScene(finaleMode);
    }
    return result;
}
