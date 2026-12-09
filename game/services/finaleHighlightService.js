import crypto from 'crypto';
import * as manager from '../manager.js';
import { calculateGameSuperlatives } from './gameService.js';
import { TIMEOUT_ANSWER_PLACEHOLDER } from '../../shared/config.js';
import { normalizeFinaleMode } from '../../shared/finalRoundModes.js';
import {
    buildDeterministicPosterImagePrompt,
    getDefaultPosterCopy,
    getFallbackPosterImageUrl,
    resolveFallbackPosterArtId
} from '../../shared/posterUtils.js';
import {
    generateCloudflarePosterImage,
    generateMatchRoast,
    generateFinaleTtsAudio,
    isAiPosterEnabled,
    isAiRoastEnabled,
    isAiTtsEnabled,
    isCloudflarePosterConfigured
} from '../../geminiService.js';

function getBattleVoteStats(battle) {
    const counts = {};
    (battle?.competitors || []).forEach(cId => { counts[cId] = 0; });
    let hasBreakdown = false;
    if (battle?.scoreBreakdown) {
        Object.entries(battle.scoreBreakdown).forEach(([cId, bd]) => {
            if (typeof bd?.votes === 'number') {
                counts[cId] = bd.votes;
                hasBreakdown = true;
            }
        });
    }
    if (!hasBreakdown && battle?.votes) {
        Object.values(battle.votes).forEach(targetId => {
            if (targetId in counts) counts[targetId]++;
        });
    }
    const totalVotes = Object.values(counts).reduce((sum, n) => sum + n, 0);
    return { counts, totalVotes };
}

function compareCandidates(a, b) {
    // 1. Real voted win > auto-win / non-win
    if (a.isVotedWin !== b.isVotedWin) return a.isVotedWin ? -1 : 1;
    // 2. Highest Round 3 pointsAwarded
    if (a.pointsAwarded !== b.pointsAwarded) return b.pointsAwarded - a.pointsAwarded;
    // 3. Highest vote share, then raw votes
    if (Math.abs(a.voteShare - b.voteShare) > 1e-9) return b.voteShare - a.voteShare;
    if (a.votes !== b.votes) return b.votes - a.votes;
    // 4. Complete 2-part answer (both title and tagline populated)
    if (a.isCompleteTwoPart !== b.isCompleteTwoPart) return a.isCompleteTwoPart ? -1 : 1;
    return 0;
}

/**
 * Selects the Best Round 3 Pitch of the Night using the 5-step spoiler-free tie-breaker cascade:
 * 1) Real voted win > auto-win, 2) highest Round 3 pointsAwarded, 3) highest vote share then raw votes,
 * 4) complete 2-part answer, 5) fair random pick among exact top ties.
 * @param {object} game
 * @param {() => number} [rng=Math.random]
 * @returns {object | null}
 */
export function selectFinalePosterHighlight(game, rng = Math.random) {
    if (!game) return null;
    const seenIds = new Set();
    const round3Battles = [...(game.battleHistory || []), ...(game.battleSchedule || [])].filter(b => {
        if (!b || typeof b !== 'object') return false;
        const isFinal = Boolean(b.genre || b.formatConfig?.formatType === 'multi_line');
        if (!isFinal) return false;
        if (b.id) {
            if (seenIds.has(b.id)) return false;
            seenIds.add(b.id);
        }
        return true;
    });

    if (round3Battles.length === 0) return null;

    const playersById = new Map((game.players || []).map(p => [p.id, p]));
    const candidates = [];

    for (const battle of round3Battles) {
        const finaleMode = normalizeFinaleMode(battle.finaleMode || battle.formatConfig?.finaleMode || game.finalRoundMode);
        const genre = String(battle.genre || battle.formatConfig?.genre || '').trim();
        const premise = String(battle.premise || battle.formatConfig?.premise || '').trim();
        const { counts: voteCounts, totalVotes } = getBattleVoteStats(battle);

        for (const cId of (battle.competitors || [])) {
            const rawAns = battle.answers?.[cId];
            if (!rawAns || rawAns === TIMEOUT_ANSWER_PLACEHOLDER) continue;
            const title = typeof rawAns === 'object' ? String(rawAns.title || '').trim() : String(rawAns).trim();
            const tagline = typeof rawAns === 'object' ? String(rawAns.tagline || '').trim() : '';
            if (!title || title === TIMEOUT_ANSWER_PLACEHOLDER) continue;

            const votes = voteCounts[cId] || 0;
            const winBonus = battle.scoreBreakdown?.[cId]?.winBonus || 0;
            const isWin = battle.winnerId === cId || winBonus > 0;
            const isVotedWin = Boolean(isWin && totalVotes > 0);
            const voteShare = totalVotes > 0 ? (votes / totalVotes) : 0;
            const pointsAwarded = Number(battle.pointsAwarded?.[cId] || 0);
            const player = playersById.get(cId);

            candidates.push({
                battleId: battle.id || 'b-3-0',
                finaleMode,
                genre,
                premise,
                creatorId: cId,
                creatorName: player?.name || 'Player',
                creatorAvatar: player?.avatar || '🦊',
                title,
                tagline,
                isVotedWin,
                pointsAwarded,
                voteShare,
                votes,
                totalVotes,
                isCompleteTwoPart: Boolean(title && tagline)
            });
        }
    }

    if (candidates.length === 0) return null;

    candidates.sort(compareCandidates);
    const best = candidates[0];
    const tiedTop = candidates.filter(c => compareCandidates(c, best) === 0);
    if (tiedTop.length === 1) return best;

    const roll = Number(typeof rng === 'function' ? rng() : Math.random());
    const idx = Math.min(tiedTop.length - 1, Math.max(0, Math.floor(roll * tiedTop.length)));
    return tiedTop[idx] || best;
}

/**
 * Builds compact spoiler-free Spotlight context & private player rank context for AI Comedy Roast generation.
 * @param {object} game
 * @param {object} superlatives
 */
export function buildMatchRoastSummary(game, superlatives = null) {
    const activeSuperlatives = superlatives || calculateGameSuperlatives(game) || {};
    const players = Array.isArray(game?.players) ? game.players : [];
    const playersById = new Map(players.map(p => [p.id, p]));
    const isUk = game?.language === 'ua' || game?.language === 'uk';

    // Collect top voted / winning moments without spoiling overall rank or total match scores
    const seenIds = new Set();
    const allBattles = [...(game?.battleHistory || []), ...(game?.battleSchedule || [])].filter(b => {
        if (!b || (b.id && seenIds.has(b.id))) return false;
        if (b.id) seenIds.add(b.id);
        return true;
    });

    const momentLines = [];
    for (const b of allBattles.slice(-8)) {
        const wId = b.winnerId || Object.entries(b.scoreBreakdown || {}).find(([, bd]) => (bd?.winBonus || 0) > 0)?.[0];
        if (!wId) continue;
        const ans = b.answers?.[wId];
        if (!ans || ans === TIMEOUT_ANSWER_PLACEHOLDER) continue;
        const formatted = typeof ans === 'object'
            ? `${ans.title || ''}${ans.tagline ? ` — ${ans.tagline}` : ''}`.trim()
            : String(ans).trim();
        if (!formatted || formatted === TIMEOUT_ANSWER_PLACEHOLDER) continue;
        const promptPreview = String(b.premise || b.prompt || '').slice(0, 70);
        momentLines.push(`- Prompt "${promptPreview}" -> Winning joke: "${formatted.slice(0, 100)}"`);
        if (momentLines.length >= 4) break;
    }

    const accoladeLines = [];
    Object.entries(activeSuperlatives).forEach(([key, val]) => {
        if (!val) return;
        const ids = Array.isArray(val.playerIds) ? val.playerIds : (val.playerId ? [val.playerId] : []);
        const names = ids.map(id => playersById.get(id)?.name).filter(Boolean);
        if (names.length > 0) {
            accoladeLines.push(`${key}: ${names.join(', ')}`);
        }
    });

    const spotlightContext = [
        `Players in room (${players.length}): ${players.map(p => p.name).join(', ')}`,
        momentLines.length > 0 ? `Funny battle moments:\n${momentLines.join('\n')}` : '',
        accoladeLines.length > 0 ? `Match awards (excluding #1 overall winner): ${accoladeLines.slice(0, 6).join(' | ')}` : ''
    ].filter(Boolean).join('\n');

    // Private per-player context (safe AFTER Podium!)
    const sorted = [...players].sort((a, b) => (b.score || 0) - (a.score || 0));
    const playersContext = sorted.map(p => {
        const rank = sorted.filter(o => (o.score || 0) > (p.score || 0)).length + 1;
        const playerAwards = Object.entries(activeSuperlatives)
            .filter(([, v]) => v && (Array.isArray(v.playerIds) ? v.playerIds.includes(p.id) : v.playerId === p.id))
            .map(([k]) => k);
        return `- playerId=${p.id}, name=${JSON.stringify(p.name)}, rank=#${rank}/${players.length}, score=${p.score || 0}pts, awards=[${playerAwards.join(',')}]`;
    }).join('\n');

    return {
        theme: game?.theme || '',
        language: isUk ? 'ua' : 'en',
        is18PlusMode: Boolean(game?.is18PlusMode),
        sillyMode: Boolean(game?.sillyMode),
        spotlightContext,
        playersContext
    };
}

function buildFallbackTtsScript(highlight, language = 'en') {
    if (!highlight?.title) return '';
    const isUk = language === 'ua' || language === 'uk';
    const cleanTitle = highlight.title.slice(0, 80);
    const cleanTag = highlight.tagline ? highlight.tagline.slice(0, 120) : '';
    if (highlight.finaleMode === 'product') {
        return isUk
            ? `Зустрічайте: ${cleanTitle}! ${cleanTag}`
            : `Call now for ${cleanTitle}! ${cleanTag}`;
    }
    if (highlight.finaleMode === 'news') {
        return isUk
            ? `Термінові новини: ${cleanTitle}. ${cleanTag}`
            : `Breaking news tonight: ${cleanTitle}. ${cleanTag}`;
    }
    return isUk
        ? `Цього вечора в кіно: ${cleanTitle}. ${cleanTag}`
        : `This summer... ${cleanTitle}. ${cleanTag}`;
}

/**
 * Starts non-blocking background generation of Finale Poster, AI Comedy Roast, and Option A TTS
 * at the start of the last Round 3 battle reveal. Never throws and never increments geminiApiErrorCount.
 * @param {object} game
 * @returns {Promise<void> | null}
 */
export function startFinaleBonusGeneration(game) {
    if (!game) return null;
    const expectedInstanceId = game.gameInstanceId || 1;
    if (game.finaleBonusStartedForInstance === expectedInstanceId && game.finaleBonusPromise) {
        return game.finaleBonusPromise;
    }

    const wantPoster = isAiPosterEnabled();
    const wantRoast = isAiRoastEnabled();
    const wantTts = isAiTtsEnabled();
    if (!wantPoster && !wantRoast) {
        return null;
    }

    game.finaleBonusStartedForInstance = expectedInstanceId;
    const highlight = wantPoster ? selectFinalePosterHighlight(game) : null;
    const superlatives = game.superlatives || calculateGameSuperlatives(game);
    const roastSummary = (wantRoast || highlight) ? buildMatchRoastSummary(game, superlatives) : null;

    const isStillValid = () => {
        const current = manager.getGame(game.id);
        return current === game
            && (game.gameInstanceId || 1) === expectedInstanceId
            && !['lobby', 'finale_spotlight', 'results'].includes(game.phase);
    };

    const buildFinalePosterPayload = (posterMeta, defaults, imageUrl, isFallbackArt) => ({
        battleId: highlight.battleId,
        finaleMode: highlight.finaleMode,
        genre: highlight.genre,
        premise: highlight.premise,
        title: highlight.title,
        tagline: highlight.tagline,
        creatorId: highlight.creatorId,
        creatorName: highlight.creatorName,
        creatorAvatar: highlight.creatorAvatar,
        imageUrl,
        isFallbackArt,
        stamp: posterMeta?.stamp || defaults.stamp,
        critic: posterMeta?.critic || defaults.critic,
        accent: posterMeta?.accent || defaults.accent,
        secondary: posterMeta?.secondary || defaults.secondary
    });

    const commitSmartWebpPoster = (posterMeta) => {
        const defaults = getDefaultPosterCopy(highlight.finaleMode, game.language);
        game.finalePosterImage = null;
        game.lastFallbackPosterArtByMode = game.lastFallbackPosterArtByMode || {};
        const lastUsedArtId = game.lastFallbackPosterArtByMode[highlight.finaleMode] || null;
        const artId = resolveFallbackPosterArtId(posterMeta?.fallbackArtId, highlight, lastUsedArtId);
        game.lastFallbackPosterArtByMode[highlight.finaleMode] = artId;
        game.finalePoster = buildFinalePosterPayload(posterMeta, defaults, getFallbackPosterImageUrl(artId), true);
    };

    const promise = (async () => {
        try {
            // Arm deterministic curated fallback poster while Gemini roast/posterMeta is in flight,
            // so slow AI responses still enter Spotlight instead of dropping the Finale Poster.
            if (wantPoster && highlight) {
                game.commitPendingSpotlightFallback = () => {
                    if (!isStillValid()) return;
                    if (!game.finalePoster) {
                        commitSmartWebpPoster(null);
                    }
                };
            }

            const roastResult = roastSummary
                ? await generateMatchRoast(roastSummary, { highlight })
                : null;

            if (!isStillValid()) return;

            const pendingRoast = (wantRoast && roastResult?.spotlightCards?.length > 0)
                ? {
                    spotlightCards: roastResult.spotlightCards,
                    byPlayerId: roastResult.byPlayerId || {}
                }
                : null;

            if (wantPoster && highlight) {
                const posterMeta = roastResult?.posterMeta || null;
                const geminiPosterOk = Boolean(posterMeta);
                const cfConfigured = isCloudflarePosterConfigured();
                const imagePrompt = posterMeta?.imagePrompt || buildDeterministicPosterImagePrompt(highlight);
                const ttsScript = posterMeta?.ttsScript || buildFallbackTtsScript(highlight, game.language);

                if (pendingRoast || geminiPosterOk) {
                    game.commitPendingSpotlightFallback = () => {
                        if (!isStillValid()) return;
                        if (pendingRoast && !game.matchRoast) {
                            game.matchRoast = pendingRoast;
                        }
                        if (geminiPosterOk && !game.finalePoster) {
                            commitSmartWebpPoster(posterMeta);
                        }
                    };
                } else {
                    game.commitPendingSpotlightFallback = null;
                }

                const [cfSettled, ttsSettled] = await Promise.allSettled([
                    cfConfigured
                        ? generateCloudflarePosterImage(imagePrompt)
                        : Promise.resolve(null),
                    (wantTts && ttsScript && (geminiPosterOk || cfConfigured))
                        ? generateFinaleTtsAudio(ttsScript, {
                            finaleMode: highlight.finaleMode,
                            language: game.language
                        })
                        : Promise.resolve(null)
                ]);

                if (!isStillValid()) return;
                game.commitPendingSpotlightFallback = null;

                if (pendingRoast) {
                    game.matchRoast = pendingRoast;
                }

                const cfImage = cfSettled.status === 'fulfilled' ? cfSettled.value : null;
                const tts = ttsSettled.status === 'fulfilled' ? ttsSettled.value : null;

                // If both Gemini and Cloudflare fail during a live match, do not fabricate a fallback poster
                // so finishMatchAndStartSpotlightOrResults skips finale_spotlight cleanly.
                if (geminiPosterOk || cfImage?.buffer) {
                    if (cfImage?.buffer) {
                        const defaults = getDefaultPosterCopy(highlight.finaleMode, game.language);
                        const clipId = crypto.randomBytes(12).toString('hex');
                        game.finalePosterImage = {
                            clipId,
                            buffer: cfImage.buffer,
                            mimeType: cfImage.mimeType || 'image/jpeg'
                        };
                        game.finalePoster = buildFinalePosterPayload(
                            posterMeta,
                            defaults,
                            `/api/games/${game.id}/poster/${clipId}`,
                            false
                        );
                    } else {
                        commitSmartWebpPoster(posterMeta);
                    }

                    if (tts?.buffer) {
                        game.finaleTtsAudio = {
                            clipId: crypto.randomBytes(12).toString('hex'),
                            buffer: tts.buffer,
                            mimeType: tts.mimeType,
                            voice: tts.voice,
                            model: tts.model,
                            durationSec: tts.durationSec
                        };
                    }
                }
            } else if (pendingRoast) {
                game.matchRoast = pendingRoast;
            }
        } catch (err) {
            console.warn(`[Game ${game.id}] Optional finale bonus generation failed cleanly:`, err?.message || err);
        } finally {
            game.commitPendingSpotlightFallback = null;
            if (game.finaleBonusPromise === promise) {
                game.finaleBonusPromise = null;
            }
        }
    })();

    game.finaleBonusPromise = promise;
    return promise;
}
