import * as helpers from '../helpers.js';
import * as manager from '../manager.js';
import * as timerService from './timerService.js';
import {
    GAME_PHASES,
    TIMEOUT_ANSWER_PLACEHOLDER,
    QUESTIONS_PER_ROUND,
    FINALE_SPOTLIGHT_SECONDS,
    SLOWPOKE_FINALE_SPOTLIGHT_SECONDS,
    FINALE_SPOTLIGHT_GRACE_MS
} from '../../shared/config.js';
import { extractCleanWords } from './wordBankEngine.js';

export function calculateGameSuperlatives(game) {
    const seenBattleIds = new Set();
    const allBattles = [...(game.battleHistory || []), ...(game.battleSchedule || [])].filter(b => {
        if (!b) return false;
        if (!b.id) return true;
        if (seenBattleIds.has(b.id)) return false;
        seenBattleIds.add(b.id);
        return true;
    });
    if (allBattles.length === 0 || !game.players || game.players.length === 0) return {};

    const playerIdsSet = new Set(game.players.map(p => p.id));
    const royaltiesByPlayer = {};
    const rainbowCountsByPlayer = {};
    const sweepCountsByPlayer = {};
    const ghostwriterCounts = {};
    const robbedVotesByPlayer = {};
    const promptWordsByPlayer = {};
    const crowdReactionsByPlayer = {};
    const matchWinnersSet = new Set();
    const admirationPairs = new Map();

    let shortestWin = null;
    let longestWin = null;
    let quickestWin = null;
    let buzzerWin = null;
    let longestBrick = null;

    game.players.forEach(p => {
        royaltiesByPlayer[p.id] = 0;
        rainbowCountsByPlayer[p.id] = 0;
        sweepCountsByPlayer[p.id] = 0;
        ghostwriterCounts[p.id] = 0;
        robbedVotesByPlayer[p.id] = 0;
        promptWordsByPlayer[p.id] = 0;
        crowdReactionsByPlayer[p.id] = 0;
    });

    const extractAnswerText = (rawAns) => {
        if (!rawAns || rawAns === TIMEOUT_ANSWER_PLACEHOLDER) return '';
        if (typeof rawAns === 'string') return rawAns;
        if (typeof rawAns === 'object' && rawAns.title !== TIMEOUT_ANSWER_PLACEHOLDER) {
            return `${rawAns.title || ''} ${rawAns.tagline || ''}`.trim();
        }
        return '';
    };

    const getBattleVoteCounts = (battle) => {
        const counts = {};
        (battle.competitors || []).forEach(cId => { counts[cId] = 0; });
        let hasBreakdownVotes = false;
        if (battle.scoreBreakdown) {
            Object.entries(battle.scoreBreakdown).forEach(([cId, bd]) => {
                if (typeof bd?.votes === 'number') {
                    counts[cId] = bd.votes;
                    hasBreakdownVotes = true;
                }
            });
        }
        if (!hasBreakdownVotes && battle.votes) {
            Object.values(battle.votes).forEach(targetId => {
                if (targetId in counts) counts[targetId]++;
            });
        }
        const totalVotes = Object.values(counts).reduce((s, n) => s + n, 0);
        return { counts, totalVotes };
    };

    allBattles.forEach((battle, bIdx) => {
        const battleKey = battle.id || `idx_${bIdx}`;
        const competitors = battle.competitors || [];
        const { counts: voteCounts, totalVotes } = getBattleVoteCounts(battle);

        // Royalties
        if (Array.isArray(battle.royalties)) {
            battle.royalties.forEach(r => {
                if (r.authorId && r.authorId in royaltiesByPlayer) {
                    royaltiesByPlayer[r.authorId] += (r.points ?? r.royalty ?? 0);
                }
            });
        }

        // Score breakdowns for rainbow and sweeps
        if (battle.scoreBreakdown) {
            Object.entries(battle.scoreBreakdown).forEach(([cId, breakdown]) => {
                if (breakdown.rainbowBonus > 0 && cId in rainbowCountsByPlayer) {
                    rainbowCountsByPlayer[cId]++;
                }
                if (breakdown.sweepBonus > 0 && cId in sweepCountsByPlayer) {
                    sweepCountsByPlayer[cId]++;
                }
            });
        }

        // Winning IDs (including tied winners)
        const winningIds = battle.winnerId
            ? [battle.winnerId]
            : Object.entries(battle.scoreBreakdown || {})
                .filter(([, bd]) => (bd?.winBonus || 0) > 0)
                .map(([cId]) => cId);
        const winningSet = new Set(winningIds);
        winningIds.forEach(wId => matchWinnersSet.add(wId));

        // Ghostwriter: authored words inside winning battle answers by other players
        if (Array.isArray(battle.royalties) && winningIds.length > 0) {
            const seenWinAuthorPairs = new Set();
            battle.royalties.forEach(r => {
                const recipientId = r.usedBy || r.recipientId;
                if (!r.authorId || !recipientId || r.authorId === recipientId) return;
                if (!(r.authorId in ghostwriterCounts) || !winningSet.has(recipientId)) return;
                const dedupKey = `${battleKey}:${r.authorId}:${recipientId}`;
                if (seenWinAuthorPairs.has(dedupKey)) return;
                seenWinAuthorPairs.add(dedupKey);
                ghostwriterCounts[r.authorId]++;
            });
        }

        // Secret Admirer: voter -> competitor consistency
        if (battle.votes && competitors.length > 0) {
            const eligibleTargets = competitors.filter(cId => Boolean(extractAnswerText(battle.answers?.[cId])));
            if (eligibleTargets.length >= 2) {
                Object.entries(battle.votes).forEach(([voterId, votedTargetId]) => {
                    if (!voterId || !playerIdsSet.has(voterId) || competitors.includes(voterId)) return;
                    if (!eligibleTargets.includes(votedTargetId)) return;
                    eligibleTargets.forEach(targetId => {
                        if (targetId === voterId) return;
                        const pairKey = `${voterId}->${targetId}`;
                        const entry = admirationPairs.get(pairKey) || { voterId, targetPlayerId: targetId, votesCast: 0, opportunities: 0 };
                        entry.opportunities++;
                        if (votedTargetId === targetId) entry.votesCast++;
                        admirationPairs.set(pairKey, entry);
                    });
                });
            }
        }

        // Per-competitor metrics: Robbed Genius, Prompt Pirate, Bricklayer
        const hasVoteTelemetry = Boolean(battle.scoreBreakdown || (battle.votes && Object.keys(battle.votes).length > 0));
        competitors.forEach(cId => {
            if (!playerIdsSet.has(cId)) return;
            const cVotes = voteCounts[cId] || 0;
            robbedVotesByPlayer[cId] += cVotes;

            const ansText = extractAnswerText(battle.answers?.[cId]);
            if (!ansText) return;

            const isPositiveOrUnvotedMock = !hasVoteTelemetry || cVotes > 0 || winningSet.has(cId);
            if (isPositiveOrUnvotedMock) {
                let pCount = typeof battle.promptWordsUsed?.[cId] === 'number' ? battle.promptWordsUsed[cId] : 0;
                if (typeof battle.promptWordsUsed?.[cId] !== 'number' && battle.answerTileIds?.[cId] && Array.isArray(battle.promptTokens)) {
                    const pIds = new Set(battle.promptTokens.map((t, i) => (typeof t === 'object' && t?.id ? t.id : `p_${i}`)));
                    const rawIds = battle.answerTileIds[cId];
                    const flatIds = Array.isArray(rawIds) ? rawIds : [...(rawIds.title || []), ...(rawIds.tagline || [])];
                    pCount = flatIds.filter(id => pIds.has(id)).length;
                }
                promptWordsByPlayer[cId] += pCount;
            }

            if (totalVotes >= 1 && cVotes === 0 && !winningSet.has(cId)) {
                const wordTokens = extractCleanWords(ansText);
                const count = wordTokens.length;
                if (count >= 8) {
                    if (!longestBrick || count > longestBrick.count) {
                        longestBrick = { playerId: cId, playerIds: [cId], count, snippet: ansText };
                    } else if (count === longestBrick.count && !longestBrick.playerIds.includes(cId)) {
                        longestBrick.playerIds.push(cId);
                    }
                }
            }
        });

        // Winning answer metrics: Minimalist, Shakespeare, Quickdraw, Buzzer Beater, Crowd Pleaser
        winningIds.forEach(wId => {
            const ansText = extractAnswerText(battle.answers?.[wId]);
            if (ansText) {
                const wordTokens = extractCleanWords(ansText);
                if (wordTokens.length > 0) {
                    const count = wordTokens.length;
                    if (!shortestWin || count < shortestWin.count) {
                        shortestWin = { playerId: wId, playerIds: [wId], count, snippet: ansText };
                    } else if (count === shortestWin.count && !shortestWin.playerIds.includes(wId)) {
                        shortestWin.playerIds.push(wId);
                    }
                    if (!longestWin || count > longestWin.count) {
                        longestWin = { playerId: wId, playerIds: [wId], count, snippet: ansText };
                    } else if (count === longestWin.count && !longestWin.playerIds.includes(wId)) {
                        longestWin.playerIds.push(wId);
                    }
                }
            }

            const timing = battle.submissionTiming?.[wId];
            if (timing && !timing.timedOut) {
                if (typeof timing.elapsedMs === 'number' && timing.elapsedMs >= 0) {
                    if (!quickestWin || timing.elapsedMs < quickestWin.ms) {
                        quickestWin = {
                            playerId: wId,
                            playerIds: [wId],
                            ms: timing.elapsedMs,
                            value: Math.max(1, Math.round(timing.elapsedMs / 1000))
                        };
                    } else if (timing.elapsedMs === quickestWin.ms && !quickestWin.playerIds.includes(wId)) {
                        quickestWin.playerIds.push(wId);
                    }
                }
                if (typeof timing.remainingMs === 'number' && timing.remainingMs >= 0 && timing.remainingMs <= 5000) {
                    if (!buzzerWin || timing.remainingMs < buzzerWin.ms) {
                        buzzerWin = {
                            playerId: wId,
                            playerIds: [wId],
                            ms: timing.remainingMs,
                            value: Math.max(1, Math.ceil(timing.remainingMs / 1000))
                        };
                    } else if (timing.remainingMs === buzzerWin.ms && !buzzerWin.playerIds.includes(wId)) {
                        buzzerWin.playerIds.push(wId);
                    }
                }
            }

            if (battle.revealReactions && typeof battle.revealReactions === 'object' && wId in crowdReactionsByPlayer) {
                const otherReactions = Object.entries(battle.revealReactions).reduce((sum, [senderId, cnt]) => {
                    return senderId !== wId ? sum + (Number(cnt) || 0) : sum;
                }, 0);
                crowdReactionsByPlayer[wId] += otherReactions;
            }
        });
    });

    const getTopPlayer = (statsMap, minThreshold = 1) => {
        let topIds = [];
        let topVal = 0;
        Object.entries(statsMap).forEach(([pid, val]) => {
            if (val < minThreshold) return;
            if (val > topVal) {
                topVal = val;
                topIds = [pid];
            } else if (val > 0 && val === topVal) {
                topIds.push(pid);
            }
        });
        return topVal >= minThreshold && topIds.length > 0 ? { playerId: topIds[0], playerIds: topIds, value: topVal } : null;
    };

    const superlatives = {};

    const topAmmo = getTopPlayer(royaltiesByPlayer);
    if (topAmmo) superlatives.ammoFactory = topAmmo;

    const topRainbow = getTopPlayer(rainbowCountsByPlayer);
    if (topRainbow) superlatives.rainbowAlchemist = topRainbow;

    const topSweep = getTopPlayer(sweepCountsByPlayer);
    if (topSweep) superlatives.cleanSweeper = topSweep;

    if (shortestWin) superlatives.minimalist = shortestWin;
    if (longestWin) superlatives.shakespeare = longestWin;

    const topGhostwriter = getTopPlayer(ghostwriterCounts);
    if (topGhostwriter) superlatives.ghostwriter = topGhostwriter;

    // Secret Admirer
    let bestRatio = 0;
    let bestVotes = 0;
    let bestAdmirerPairs = [];
    admirationPairs.forEach(entry => {
        if (entry.votesCast < 2 || entry.opportunities < 2) return;
        const ratio = entry.votesCast / entry.opportunities;
        if (ratio < 0.6) return;
        if (ratio > bestRatio || (ratio === bestRatio && entry.votesCast > bestVotes)) {
            bestRatio = ratio;
            bestVotes = entry.votesCast;
            bestAdmirerPairs = [entry];
        } else if (ratio === bestRatio && entry.votesCast === bestVotes) {
            bestAdmirerPairs.push(entry);
        }
    });
    if (bestAdmirerPairs.length > 0) {
        const voterIds = [...new Set(bestAdmirerPairs.map(p => p.voterId))];
        superlatives.secretAdmirer = {
            playerId: voterIds[0],
            playerIds: voterIds,
            targetPlayerId: bestAdmirerPairs[0].targetPlayerId,
            value: bestVotes,
            total: bestAdmirerPairs[0].opportunities,
            rate: Math.round(bestRatio * 100),
            pairs: bestAdmirerPairs.map(p => ({ voterId: p.voterId, targetPlayerId: p.targetPlayerId }))
        };
    }

    // Robbed Genius (non-winners only, min 2 votes)
    const robbedEligible = {};
    Object.entries(robbedVotesByPlayer).forEach(([pid, votes]) => {
        if (!matchWinnersSet.has(pid)) robbedEligible[pid] = votes;
    });
    const topRobbed = getTopPlayer(robbedEligible, 2);
    if (topRobbed) superlatives.robbedGenius = topRobbed;

    const topPirate = getTopPlayer(promptWordsByPlayer, 2);
    if (topPirate) superlatives.promptPirate = topPirate;

    if (quickestWin) superlatives.quickdraw = quickestWin;
    if (buzzerWin) superlatives.buzzerBeater = buzzerWin;

    const topCrowd = getTopPlayer(crowdReactionsByPlayer, 2);
    if (topCrowd) superlatives.crowdPleaser = topCrowd;

    if (longestBrick) superlatives.bricklayer = longestBrick;

    // Comeback Kid: bottom half after Round 2 -> Top 3 Final Podium with >= 2 rank jump
    if (game.players.length >= 4 && game.round2Ranks) {
        const bottomCutoff = Math.ceil(game.players.length / 2);
        let bestJump = 1;
        let bestFinalRank = Infinity;
        let bestComebackIds = [];
        let bestFromRank = null;
        let bestToRank = null;

        game.players.forEach(p => {
            const r2Rank = game.round2Ranks[p.id];
            if (typeof r2Rank !== 'number' || r2Rank <= bottomCutoff) return;
            const myScore = p.score || 0;
            const finalRank = game.players.filter(o => (o.score || 0) > myScore).length + 1;
            const jump = r2Rank - finalRank;
            if (finalRank <= 3 && jump >= 2) {
                if (jump > bestJump || (jump === bestJump && finalRank < bestFinalRank)) {
                    bestJump = jump;
                    bestFinalRank = finalRank;
                    bestComebackIds = [p.id];
                    bestFromRank = r2Rank;
                    bestToRank = finalRank;
                } else if (jump === bestJump && finalRank === bestFinalRank) {
                    bestComebackIds.push(p.id);
                }
            }
        });

        if (bestComebackIds.length > 0) {
            superlatives.comebackKid = {
                playerId: bestComebackIds[0],
                playerIds: bestComebackIds,
                value: bestJump,
                fromRank: bestFromRank,
                toRank: bestToRank
            };
        }
    }

    return superlatives;
}

function archiveCompletedBattleSchedule(game) {
    if (!Array.isArray(game.battleHistory)) {
        game.battleHistory = [];
    }
    if (Array.isArray(game.battleSchedule) && game.battleSchedule.length > 0) {
        const archivedIds = new Set(game.battleHistory.map(b => b?.id).filter(Boolean));
        game.battleSchedule.forEach(b => {
            if (!b || (!b.winnerId && !b.scoreBreakdown)) return;
            if (b.id && archivedIds.has(b.id)) return;
            if (b.id) archivedIds.add(b.id);
            game.battleHistory.push(b);
        });
        game.battleSchedule = [];
    }
    if (typeof game.currentRound === 'number' && game.currentRound > QUESTIONS_PER_ROUND.length) {
        game.currentRound = QUESTIONS_PER_ROUND.length;
    }
}

function enterFinaleSpotlightPhase(io, game) {
    const baseSec = timerService.getTimerValue(game, FINALE_SPOTLIGHT_SECONDS, SLOWPOKE_FINALE_SPOTLIGHT_SECONDS);
    const ttsDuration = Number(game.finaleTtsAudio?.durationSec || 0);
    const duration = ttsDuration > 0
        ? Math.min(20, Math.max(baseSec, Math.ceil(ttsDuration) + 3))
        : baseSec;
    game.finaleSpotlightDuration = duration;
    timerService.startPhaseTimer(io, game, 'finale_spotlight', duration, (ioArg, g) => endGame(ioArg, g));
}

export async function finishMatchAndStartSpotlightOrResults(io, game, { graceMs = FINALE_SPOTLIGHT_GRACE_MS } = {}) {
    if (
        !game ||
        game.phase === 'finale_spotlight' ||
        game.phase === 'results' ||
        game.phase === GAME_PHASES.FINALIZING_RESULTS
    ) {
        return;
    }

    timerService.clearPhaseTimer(game);
    archiveCompletedBattleSchedule(game);

    if (game.finaleBonusPromise) {
        const expectedInstanceId = game.gameInstanceId || 1;
        game.phase = GAME_PHASES.FINALIZING_RESULTS;
        game.phaseEndTime = null;
        helpers.broadcastGameState(io, game.id);

        try {
            await Promise.race([
                game.finaleBonusPromise,
                new Promise(resolve => setTimeout(resolve, graceMs))
            ]);
        } catch {}
        if (
            (manager.getGame(game.id) && manager.getGame(game.id) !== game) ||
            (game.gameInstanceId || 1) !== expectedInstanceId ||
            game.phase === 'results' ||
            game.phase === 'finale_spotlight' ||
            game.phase === 'lobby'
        ) {
            return;
        }
        if (game.finaleBonusPromise && typeof game.commitPendingSpotlightFallback === 'function') {
            try {
                game.commitPendingSpotlightFallback();
            } catch {}
            game.commitPendingSpotlightFallback = null;
        }
    }

    const hasSpotlightContent = Boolean(game.finalePoster || (game.matchRoast?.spotlightCards?.length > 0));
    if (hasSpotlightContent) {
        enterFinaleSpotlightPhase(io, game);
    } else {
        endGame(io, game);
    }
}

export function endGame(io, game) {
    if (!game) return;
    console.log(`[Game ${game.id}] Ending game.`);
    timerService.clearPhaseTimer(game);
    archiveCompletedBattleSchedule(game);
    game.players.sort((a, b) => (b.score || 0) - (a.score || 0));
    game.superlatives = calculateGameSuperlatives(game);
    game.phase = 'results';
    game.phaseEndTime = null;
    const voLang = (game.language === 'ua' || game.language === 'uk') ? 'uk' : 'en';
    helpers.playSoundOnClients(io, game, `vo_final_scores_${voLang}`);
    helpers.broadcastGameState(io, game.id);

    // Strip heavy ephemeral word bank / token arrays from battleHistory once results are broadcast
    if (Array.isArray(game.battleHistory)) {
        game.battleHistory.forEach(b => {
            if (b && typeof b === 'object') {
                delete b.wordBanks;
                delete b.promptTokens;
                delete b.answerTileIds;
            }
        });
    }
    game.reserveQuestions = {};
    game.partialAnswers = {};
    game.preGeneratedFallbackWords = [];
    game.finaleTtsAudio = null;
    game.commitPendingSpotlightFallback = null;
}

export function resetGameForRestart(game) {
    if (!game) return;
    console.log(`[Game ${game.id}] Resetting for a new game.`);

    const originalPlayerCount = game.players.length;
    game.players = game.players.filter(p => p.socketId);
    if (game.players.length < originalPlayerCount) {
        console.log(`[Game ${game.id}] Removed ${originalPlayerCount - game.players.length} disconnected players on restart.`);
    }
    
    timerService.clearPhaseTimer(game);
    if (game.hostReassignmentTimerId) clearTimeout(game.hostReassignmentTimerId);
    if (game.playerReconnectionTimers) Object.values(game.playerReconnectionTimers).forEach(timerId => clearTimeout(timerId));
    if (game.playerAwayTimers) Object.values(game.playerAwayTimers).forEach(timerId => clearTimeout(timerId));
    if (game.inactivityTimeoutId) clearTimeout(game.inactivityTimeoutId);

    const MAX_HISTORY_ITEMS = 250;
    const capHistory = (items) => (items.length > MAX_HISTORY_ITEMS ? items.slice(-MAX_HISTORY_ITEMS) : items);

    const preservedUsedFallbackThemes = capHistory([...new Set([
        ...(game.usedFallbackThemes || []),
        ...(game.theme ? [game.theme] : [])
    ])]);
    const preservedUsedThemesHistory = capHistory([...new Set([
        ...(game.usedThemesHistory || []),
        ...(game.theme ? [game.theme] : [])
    ])]);
    const preservedUsedQuestions = capHistory([...new Set(game.usedQuestions || [])]);
    const preservedUsedBattlePrompts = capHistory([...new Set(game.usedBattlePrompts || [])]);
    const preservedUsedFinalPrompts = capHistory([...new Set(game.usedFinalPrompts || [])]);
    const preservedLastFinalRoundMode = game.lastFinalRoundMode || null;
    const preservedUsedFinalRoundModes = [...new Set(game.usedFinalRoundModes || [])];
    const preservedLastFallbackPosterArtByMode = { ...(game.lastFallbackPosterArtByMode || {}) };
    const nextGameInstanceId = (game.gameInstanceId || 1) + 1;

    Object.assign(game, {
        phase: 'lobby',
        gameInstanceId: nextGameInstanceId,
        currentRound: 0,
        theme: '',
        sillyMode: Boolean(game.sillyMode),
        is18PlusMode: Boolean(game.is18PlusMode),
        slowpokeMode: Boolean(game.slowpokeMode),
        isGeneratingThemes: false,
        geminiApiErrorCount: 0,
        answerHistory: [],
        battleHistory: [],
        superlatives: null,
        pairHistory: {},
        playerUsedBundles: {},
        reserveQuestions: {},
        playerAnswers: {},
        battleSchedule: [],
        preGeneratedBattlePrompts: [],
        finalRoundData: null,
        finalRoundMode: null,
        finalRoundModeCommitted: null,
        lastFinalRoundMode: preservedLastFinalRoundMode,
        usedFinalRoundModes: preservedUsedFinalRoundModes,
        lastFallbackPosterArtByMode: preservedLastFallbackPosterArtByMode,
        phaseEndTime: null,
        phaseStartTime: null,
        phaseInitialDuration: null,
        round2Ranks: null,
        phaseOnExpire: null,
        pausedAt: null,
        pausedRemainingMs: null,
        isPaused: false,
        usedFallbackThemes: preservedUsedFallbackThemes,
        usedThemesHistory: preservedUsedThemesHistory,
        usedQuestions: preservedUsedQuestions,
        usedBattlePrompts: preservedUsedBattlePrompts,
        usedFinalPrompts: preservedUsedFinalPrompts,
        acceptingLateQuestionPartials: false,
        partialAnswers: {},
        playerSeenChunks: {},
        preGeneratedFallbackWords: [],
        prefetchedRoundData: null,
        prefetchedRoundPromise: null,
        prefetchedFinalRoundPrompts: null,
        prefetchedFinalRoundMode: null,
        prefetchedFinalRoundPromise: null,
        finalePoster: null,
        finalePosterImage: null,
        matchRoast: null,
        finaleTtsAudio: null,
        finaleBonusPromise: null,
        commitPendingSpotlightFallback: null,
        finaleBonusStartedForInstance: null,
        finaleSpotlightDuration: null,
        currentVotingBattleIndex: 0,
        playerReconnectionTimers: {},
        playerAwayTimers: {},
        hostReassignmentTimerId: null,
        inactivityTimeoutId: null,
    });

    if (game.playerActionCooldowns) game.playerActionCooldowns.clear();
    game.players.forEach(p => {
        p.score = 0;
        p.hasUsedTimeBoost = false;
    });
    helpers.assignHostPlayer(game);
    
    return game;
}