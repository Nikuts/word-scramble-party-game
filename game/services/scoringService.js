import * as helpers from '../helpers.js';
import { isStopwordOrConnector } from './wordBankEngine.js';
import { buildBattleTileLookup } from './pairingService.js';
import {
    TIMEOUT_ANSWER_PLACEHOLDER,
    POINTS_PER_ROUND,
    VICTORY_BONUS_PER_ROUND,
    CLEAN_SWEEP_BONUS_PER_ROUND,
    FLAT_ROYALTY_PER_ROUND,
    RAINBOW_BONUS_PER_ROUND
} from '../../shared/config.js';

export function calculateBattlePoints(game, battle) {
    if (!battle || battle.pointsAwarded) return;

    const competitors = battle.competitors || [];
    battle.pointsAwarded = {};
    battle.scoreBreakdown = {};
    battle.annotatedAnswers = {};
    battle.winnerId = null;
    battle.royalties = [];
    battle.promptWordsUsed = {};

    const compPlayers = competitors.map(cId => game.players.find(p => p.id === cId)).filter(Boolean);
    if (compPlayers.length < competitors.length) {
        console.error(`[Game ${game.id}] One or more competitors missing in battle ${battle.id}.`);
    }

    competitors.forEach(cId => {
        battle.pointsAwarded[cId] = 0;
        battle.scoreBreakdown[cId] = {
            votes: 0,
            votePoints: 0,
            winBonus: 0,
            sweepBonus: 0,
            rainbowBonus: 0,
            total: 0
        };
    });

    const roundIdx = Math.max(0, Math.min((game.currentRound || 1) - 1, 2));
    const battlePool = POINTS_PER_ROUND[roundIdx] || 1000;
    const winBonus = VICTORY_BONUS_PER_ROUND[roundIdx] || 200;
    const sweepBonus = CLEAN_SWEEP_BONUS_PER_ROUND[roundIdx] || 150;
    const flatRoyalty = FLAT_ROYALTY_PER_ROUND[roundIdx] || 50;
    const rainbowBonus = RAINBOW_BONUS_PER_ROUND[roundIdx] || 100;

    const answeredCompetitors = [];
    const voteCounts = {};
    competitors.forEach(cId => {
        voteCounts[cId] = 0;
        const ans = battle.answers[cId];
        const hasAnswer = ans && ans !== TIMEOUT_ANSWER_PLACEHOLDER && (!ans.title || ans.title !== TIMEOUT_ANSWER_PLACEHOLDER);
        if (hasAnswer) {
            answeredCompetitors.push(cId);
        }
    });

    Object.values(battle.votes || {}).forEach(vId => {
        if (vId in voteCounts && answeredCompetitors.includes(vId)) {
            voteCounts[vId]++;
        }
    });

    const totalVotes = Object.values(voteCounts).reduce((sum, v) => sum + v, 0);
    const compPoints = {};
    competitors.forEach(cId => {
        compPoints[cId] = 0;
    });

    if (answeredCompetitors.length === 1) {
        const winnerId = answeredCompetitors[0];
        const autoWinVotePoints = battlePool;
        compPoints[winnerId] = autoWinVotePoints + winBonus;
        battle.winnerId = winnerId;
        voteCounts[winnerId] = 1; // Eligible for royalties & rainbow bonus calculation
        battle.scoreBreakdown[winnerId] = {
            votes: 0,
            votePoints: autoWinVotePoints,
            winBonus: winBonus,
            sweepBonus: 0,
            rainbowBonus: 0,
            total: compPoints[winnerId]
        };
    } else if (answeredCompetitors.length === 0) {
        // No one answered - all get 0
    } else {
        competitors.forEach(cId => {
            const vCount = voteCounts[cId] || 0;
            const vPts = totalVotes > 0 ? Math.floor((vCount / totalVotes) * battlePool) : 0;
            compPoints[cId] = vPts;
            battle.scoreBreakdown[cId].votes = vCount;
            battle.scoreBreakdown[cId].votePoints = vPts;
        });

        const maxVotes = Math.max(...answeredCompetitors.map(cId => voteCounts[cId]));
        const topCompetitors = answeredCompetitors.filter(cId => voteCounts[cId] === maxVotes && maxVotes > 0);

        if (topCompetitors.length === 1) {
            const winnerId = topCompetitors[0];
            battle.winnerId = winnerId;
            compPoints[winnerId] += winBonus;
            battle.scoreBreakdown[winnerId].winBonus = winBonus;
            if (totalVotes >= 2 && maxVotes === totalVotes) {
                compPoints[winnerId] += sweepBonus;
                battle.scoreBreakdown[winnerId].sweepBonus = sweepBonus;
            }
        } else if (topCompetitors.length > 1) {
            const splitWin = Math.floor(winBonus / topCompetitors.length);
            topCompetitors.forEach(cId => {
                compPoints[cId] += splitWin;
                battle.scoreBreakdown[cId].winBonus = splitWin;
            });
        }
    }

    const tokenizeAnswer = (ans) => {
        if (!ans || ans === TIMEOUT_ANSWER_PLACEHOLDER) return [];
        if (typeof ans === 'object') {
            return helpers.tokenizeText(`${ans.title || ''} ${ans.tagline || ''}`);
        }
        return helpers.tokenizeText(ans);
    };

    const processCompetitorRoyalties = (competitorId, competitorVotes) => {
        if (!answeredCompetitors.includes(competitorId)) return 0;

        const ansCleanWordCount = tokenizeAnswer(battle.answers?.[competitorId])
            .map(w => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
            .filter(Boolean).length;
        if (competitorVotes <= 0 && ansCleanWordCount < 3) return 0;

        const distinctAuthors = new Set();
        const submittedTileIds = battle.answerTileIds?.[competitorId];

        if (submittedTileIds) {
            const tileMap = buildBattleTileLookup(battle, competitorId);
            const flatIds = Array.isArray(submittedTileIds)
                ? submittedTileIds
                : [...(submittedTileIds.title || []), ...(submittedTileIds.tagline || [])];

            flatIds.forEach(tid => {
                const tile = tileMap.get(tid);
                if (!tile || !tile.authorId || tile.authorId === competitorId) return;
                if (tile.source === 'prompt' || tile.source === 'punctuation' || tile.source === 'connector') return;
                const cleanWord = String(tile.text || '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLowerCase();
                if (!cleanWord || isStopwordOrConnector(cleanWord, game.language)) return;
                distinctAuthors.add(tile.authorId);
            });
        } else {
            const ansWords = tokenizeAnswer(battle.answers[competitorId]).map(w => w.toLowerCase());
            const bankTokens = battle.wordBanks?.[competitorId] || [];

            ansWords.forEach(wordText => {
                const cleanWord = wordText.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLowerCase();
                if (!cleanWord) return;
                if (isStopwordOrConnector(cleanWord, game.language)) return;

                const match = bankTokens.find(bt => {
                    const text = (typeof bt === 'object' && bt !== null ? bt.text : bt).toLowerCase();
                    const authorId = typeof bt === 'object' && bt !== null ? bt.authorId : null;
                    const source = typeof bt === 'object' && bt !== null ? bt.source : null;
                    const isPunc = source === 'punctuation' || source === 'connector' || /^[^\p{L}\p{N}]+$/u.test(text);
                    return !isPunc && text === cleanWord && authorId && authorId !== competitorId;
                });
                if (match && match.authorId) {
                    distinctAuthors.add(match.authorId);
                }
            });
        }

        distinctAuthors.forEach(authorId => {
            const author = game.players.find(p => p.id === authorId);
            if (author) {
                author.score += flatRoyalty;
                battle.pointsAwarded[authorId] = (battle.pointsAwarded[authorId] || 0) + flatRoyalty;
                battle.royalties.push({
                    authorId,
                    authorName: author.name,
                    usedBy: competitorId,
                    points: flatRoyalty
                });
            }
        });

        const rainbowThreshold = (game.players?.length === 3) ? 2 : 3;
        if (competitorVotes > 0 && distinctAuthors.size >= rainbowThreshold) {
            return rainbowBonus;
        }
        return 0;
    };

    const annotateFromTileIds = (tileIdsList, tileMap, competitorId, authorIndexMap, nextIndexRef) => {
        if (!Array.isArray(tileIdsList) || tileIdsList.length === 0) return [];
        return tileIdsList.map(tid => {
            const tile = tileMap.get(tid);
            if (!tile) return null;
            const text = String(tile.text || '');
            const cleanWord = text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLowerCase();
            let authorIndex = -1;
            const isPuncOrPrompt = tile.source === 'prompt' || tile.source === 'punctuation' || tile.source === 'connector' || /^[^\p{L}\p{N}]+$/u.test(text);
            if (!isPuncOrPrompt && cleanWord && !isStopwordOrConnector(cleanWord, game.language) && tile.authorId && tile.authorId !== competitorId) {
                if (!authorIndexMap.has(tile.authorId)) {
                    authorIndexMap.set(tile.authorId, nextIndexRef.value++);
                }
                authorIndex = authorIndexMap.get(tile.authorId);
            }
            return { text, authorIndex };
        }).filter(Boolean);
    };

    const annotateWords = (rawText, bankTokens, competitorId) => {
        if (!rawText || rawText === TIMEOUT_ANSWER_PLACEHOLDER) return [];
        const words = String(rawText).trim().split(/\s+/).filter(Boolean);
        const authorIndexMap = new Map();
        let nextIndex = 0;

        return words.map(w => {
            const cleanWord = w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLowerCase();
            let authorIndex = -1;
            if (cleanWord && !isStopwordOrConnector(cleanWord, game.language)) {
                const match = bankTokens.find(bt => {
                    const bText = (typeof bt === 'object' && bt !== null ? bt.text : bt).toLowerCase();
                    const bAuthor = typeof bt === 'object' && bt !== null ? bt.authorId : null;
                    const bSource = typeof bt === 'object' && bt !== null ? bt.source : null;
                    const isPunc = bSource === 'punctuation' || bSource === 'connector' || /^[^\p{L}\p{N}]+$/u.test(bText);
                    return !isPunc && bText === cleanWord && bAuthor && bAuthor !== competitorId;
                });
                if (match && match.authorId) {
                    if (!authorIndexMap.has(match.authorId)) {
                        authorIndexMap.set(match.authorId, nextIndex++);
                    }
                    authorIndex = authorIndexMap.get(match.authorId);
                }
            }
            return { text: w, authorIndex };
        });
    };

    competitors.forEach(cId => {
        const rainbow = processCompetitorRoyalties(cId, voteCounts[cId]);
        compPoints[cId] += rainbow;

        battle.scoreBreakdown[cId].rainbowBonus = rainbow;
        battle.scoreBreakdown[cId].total = compPoints[cId];

        const player = game.players.find(p => p.id === cId);
        if (player) {
            player.score += compPoints[cId];
        }
        battle.pointsAwarded[cId] = (battle.pointsAwarded[cId] || 0) + compPoints[cId];

        const rawAns = battle.answers[cId];
        const submittedTileIds = battle.answerTileIds?.[cId];
        if (answeredCompetitors.includes(cId)) {
            if (submittedTileIds) {
                const tileMap = buildBattleTileLookup(battle, cId);
                const flatIds = Array.isArray(submittedTileIds)
                    ? submittedTileIds
                    : [...(submittedTileIds.title || []), ...(submittedTileIds.tagline || [])];
                battle.promptWordsUsed[cId] = flatIds.reduce((cnt, tid) => {
                    const tile = tileMap.get(tid);
                    return (tile && tile.source === 'prompt' && /[\p{L}\p{N}]/u.test(String(tile.text || ''))) ? cnt + 1 : cnt;
                }, 0);
            } else {
                const promptWordSet = new Set(
                    (battle.promptTokens || [])
                        .map(pt => String(typeof pt === 'object' && pt !== null ? pt.text : pt)
                            .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
                            .toLowerCase())
                        .filter(w => w && !isStopwordOrConnector(w, game.language))
                );
                const ansWords = tokenizeAnswer(rawAns)
                    .map(w => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLowerCase())
                    .filter(w => w && !isStopwordOrConnector(w, game.language));
                battle.promptWordsUsed[cId] = ansWords.filter(w => promptWordSet.has(w)).length;
            }
        } else {
            battle.promptWordsUsed[cId] = 0;
        }
        if (submittedTileIds) {
            const tileMap = buildBattleTileLookup(battle, cId);
            const authorIndexMap = new Map();
            const nextIndexRef = { value: 0 };
            if (Array.isArray(submittedTileIds)) {
                battle.annotatedAnswers[cId] = {
                    isFinal: false,
                    words: annotateFromTileIds(submittedTileIds, tileMap, cId, authorIndexMap, nextIndexRef)
                };
            } else if (typeof submittedTileIds === 'object') {
                battle.annotatedAnswers[cId] = {
                    isFinal: true,
                    title: annotateFromTileIds(submittedTileIds.title || [], tileMap, cId, authorIndexMap, nextIndexRef),
                    tagline: annotateFromTileIds(submittedTileIds.tagline || [], tileMap, cId, authorIndexMap, nextIndexRef)
                };
            }
        } else {
            const bankTokens = battle.wordBanks[cId] || [];
            if (rawAns && typeof rawAns === 'object' && (rawAns.title || rawAns.tagline)) {
                battle.annotatedAnswers[cId] = {
                    isFinal: true,
                    title: annotateWords(rawAns.title, bankTokens, cId),
                    tagline: annotateWords(rawAns.tagline, bankTokens, cId)
                };
            } else if (typeof rawAns === 'string') {
                battle.annotatedAnswers[cId] = {
                    isFinal: false,
                    words: annotateWords(rawAns, bankTokens, cId)
                };
            }
        }
    });
}
