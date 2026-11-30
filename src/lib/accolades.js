import { formatWinsLabel, formatWordsLabel, formatVotesLabel } from '../ui_text.js';

export const ACCOLADE_ORDER = [
    'ammoFactory',
    'rainbowAlchemist',
    'cleanSweeper',
    'ghostwriter',
    'secretAdmirer',
    'comebackKid',
    'quickdraw',
    'buzzerBeater',
    'crowdPleaser',
    'promptPirate',
    'minimalist',
    'shakespeare',
    'robbedGenius',
    'bricklayer'
];

export const ACCOLADE_ICONS = {
    ammoFactory: 'bolt',
    rainbowAlchemist: 'sparkles',
    cleanSweeper: 'trophy',
    ghostwriter: 'edit',
    secretAdmirer: 'heart',
    comebackKid: 'trending-up',
    quickdraw: 'flame',
    buzzerBeater: 'hourglass',
    crowdPleaser: 'confetti',
    promptPirate: 'dice',
    minimalist: 'sword',
    shakespeare: 'book',
    robbedGenius: 'warning',
    bricklayer: 'clock'
};

export function stripLeadingEmoji(text) {
    return String(text || '').replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '');
}

export function getAwardRecipients(award, players = []) {
    if (!award || !Array.isArray(players)) return [];
    const ids = Array.isArray(award.playerIds) && award.playerIds.length > 0
        ? award.playerIds
        : (award.playerId ? [award.playerId] : []);
    return ids.map((id) => players.find((p) => p.id === id)).filter(Boolean);
}

export function getOrderedAccolades(superlatives, players = []) {
    if (!superlatives || typeof superlatives !== 'object' || Array.isArray(superlatives)) return [];
    return ACCOLADE_ORDER
        .map((key) => {
            const award = superlatives[key];
            if (!award) return null;
            const winners = getAwardRecipients(award, players);
            if (winners.length === 0) return null;
            return {
                key,
                award,
                winners,
                icon: ACCOLADE_ICONS[key] || 'trophy'
            };
        })
        .filter(Boolean);
}

export function formatAccoladeStat(key, award, dict = {}, lang = 'en', players = [], viewerPlayerId = null) {
    if (!award) return '';
    switch (key) {
        case 'ammoFactory':
            return award.value > 0 ? `+${award.value} ${dict?.royaltiesSummary || 'ROYALTIES'}` : '';
        case 'minimalist':
        case 'shakespeare':
            return award.count > 0 ? `${award.count}${dict?.wordsShortUnit || 'w'}` : '';
        case 'ghostwriter':
            return award.value > 0 ? formatWinsLabel(award.value, dict, lang) : '';
        case 'secretAdmirer': {
            const pairs = Array.isArray(award.pairs) ? award.pairs : [];
            let resolvedTargetId = award.targetPlayerId;
            if (viewerPlayerId && pairs.length > 0) {
                const myPair = pairs.find((p) => p.voterId === viewerPlayerId);
                if (myPair?.targetPlayerId) {
                    resolvedTargetId = myPair.targetPlayerId;
                }
            } else if (!viewerPlayerId && pairs.length > 1) {
                const distinctTargets = new Set(pairs.map((p) => p.targetPlayerId).filter(Boolean));
                if (distinctTargets.size > 1) {
                    resolvedTargetId = null;
                }
            }
            const target = resolvedTargetId && Array.isArray(players)
                ? players.find((p) => p.id === resolvedTargetId)
                : null;
            if (target?.name && award.value > 0 && award.total > 0) {
                return `→ ${target.name} · ${award.value}/${award.total}`;
            }
            return award.value > 0 && award.total > 0 ? `${award.value}/${award.total} (${award.rate || 0}%)` : '';
        }
        case 'robbedGenius':
            return award.value > 0 ? `${award.value} ${formatVotesLabel(award.value, dict, lang)}` : '';
        case 'promptPirate':
            return award.value > 0 ? `${award.value} ${formatWordsLabel(award.value, dict, lang)}` : '';
        case 'quickdraw':
            return award.value > 0 ? `${award.value}${dict?.secondsShort || 's'}` : '';
        case 'buzzerBeater':
            return award.value > 0 ? `${award.value}${dict?.secondsLeftShort || 's left'}` : '';
        case 'crowdPleaser':
            return award.value > 0 ? `${award.value} ${dict?.reactionsShort || 'REACTS'}` : '';
        case 'bricklayer':
            return award.count > 0 ? `${award.count}${dict?.wordsShortUnit || 'w'} · ${dict?.zeroVotesShort || '0 VOTES'}` : '';
        case 'comebackKid':
            return (award.fromRank && award.toRank) ? `#${award.fromRank} → #${award.toRank}` : `+${award.value}`;
        default:
            return award.value > 0 ? `${award.value}x` : '';
    }
}
