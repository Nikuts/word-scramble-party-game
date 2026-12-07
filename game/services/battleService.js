import { generateFinalRoundData } from '../../geminiService.js';
import { getFallbackFinalRoundPrompts } from '../fallback/index.js';
import * as helpers from '../helpers.js';
import * as timerService from './timerService.js';
import * as manager from '../manager.js';
import * as roundService from './roundService.js';
import { startFinaleBonusGeneration } from './finaleHighlightService.js';
import {
    generateWordBanks,
    generateWordBanksWithWorker,
    terminateWordBankWorker,
    buildEmergencyWordBanks
} from './wordBankWorkerPool.js';
import {
    generateBattlePairings,
    generateBattleSchedule,
    buildBattleTileLookup,
    recordPlayerUsedBundles,
    resolveBattleSubmission
} from './pairingService.js';
import { calculateBattlePoints } from './scoringService.js';
import {
    isFinalPromptUsed,
    getAvoidFinalPromptsForMode
} from '../../shared/finalRoundModes.js';
import {
    TIMEOUT_ANSWER_PLACEHOLDER,
    QUESTIONS_PER_ROUND,
    BATTLE_GET_READY_SECONDS,
    VOTING_GET_READY_SECONDS,
    SECONDS_PER_VOTE,
    FINAL_BATTLE_SECONDS_PER_VOTE,
    SLOWPOKE_BATTLE_GET_READY_SECONDS,
    SLOWPOKE_VOTING_GET_READY_SECONDS,
    SLOWPOKE_SECONDS_PER_VOTE,
    SLOWPOKE_FINAL_BATTLE_SECONDS_PER_VOTE,
    SECONDS_PER_BATTLE_ANSWER,
    FINAL_BATTLE_SECONDS_PER_ANSWER,
    SLOWPOKE_SECONDS_PER_BATTLE_ANSWER,
    SLOWPOKE_FINAL_BATTLE_SECONDS_PER_ANSWER,
    getBattleRevealDurationSeconds
} from '../../shared/config.js';

export {
    generateWordBanks,
    generateWordBanksWithWorker,
    terminateWordBankWorker,
    buildEmergencyWordBanks,
    generateBattlePairings,
    generateBattleSchedule,
    buildBattleTileLookup,
    recordPlayerUsedBundles,
    resolveBattleSubmission,
    calculateBattlePoints
};

export async function prepareBattlePhase(io, game, { graceFlushMs = 0 } = {}) {
    if (!game || game.phase !== 'question') return;

    console.log(`[Game ${game.id}] Preparing Battle Phase.`);
    const expectedInstanceId = game.gameInstanceId || 1;
    const effectiveGraceMs = Math.max(0, Number(graceFlushMs) || 0);
    game.phase = 'preparing_battles';
    game.acceptingLateQuestionPartials = effectiveGraceMs > 0;
    helpers.broadcastGameState(io, game.id);
    timerService.clearPhaseTimer(game);

    const gracePromise = effectiveGraceMs > 0
        ? new Promise(resolve => setTimeout(resolve, effectiveGraceMs))
        : null;

    const isFinalRound = game.currentRound === QUESTIONS_PER_ROUND.length;
    const playersInRound = game.players.filter(p => p.id in game.playerAnswers);
    const playerIds = playersInRound.map(p => p.id);
    const battleGroups = generateBattlePairings(playerIds, game.currentRound || 1, game.pairHistory || null);
    const numBattles = battleGroups.length || game.players.length;

    let promptsForThisRound = [];
    let activeFinaleMode = null;

    try {
        if (isFinalRound) {
            activeFinaleMode = roundService.commitFinalRoundMode(game);
            if (!game.prefetchedFinalRoundPrompts && game.prefetchedFinalRoundPromise) {
                try {
                    await game.prefetchedFinalRoundPromise;
                } catch (e) {
                    console.warn(`[Game ${game.id}] Final round prefetch promise rejected:`, e);
                }
                game.prefetchedFinalRoundPromise = null;
            }
            const usedFinalSet = new Set(game.usedFinalPrompts || []);
            const prefetchMatchesMode = !game.prefetchedFinalRoundMode || game.prefetchedFinalRoundMode === activeFinaleMode;
            if (prefetchMatchesMode && Array.isArray(game.prefetchedFinalRoundPrompts) && game.prefetchedFinalRoundPrompts.length > 0) {
                console.log(`[Game ${game.id}] ⚡ Using pre-fetched Final Round (${activeFinaleMode}) Prompts!`);
                promptsForThisRound = game.prefetchedFinalRoundPrompts.filter(
                    p => p && !isFinalPromptUsed(usedFinalSet, activeFinaleMode, p.genre, p.premise)
                );
                game.prefetchedFinalRoundPrompts = null;
                game.prefetchedFinalRoundMode = null;
                game.prefetchedFinalRoundPromise = null;
            } else {
                game.prefetchedFinalRoundPrompts = null;
                game.prefetchedFinalRoundMode = null;
                const finalPrompts = await generateFinalRoundData(
                    game.theme,
                    game.language,
                    numBattles,
                    game.is18PlusMode,
                    game.sillyMode,
                    getAvoidFinalPromptsForMode(game.usedFinalPrompts, activeFinaleMode, 12),
                    activeFinaleMode,
                    { numPlayers: game.players.length }
                );
                if (finalPrompts) {
                    promptsForThisRound = finalPrompts.filter(
                        p => p && !isFinalPromptUsed(usedFinalSet, activeFinaleMode, p.genre, p.premise)
                    );
                } else {
                    promptsForThisRound = getFallbackFinalRoundPrompts(game.language, numBattles, usedFinalSet, activeFinaleMode);
                }
            }
            if (promptsForThisRound.length < numBattles) {
                const seenInBatch = new Set([
                    ...usedFinalSet,
                    ...promptsForThisRound.map(p => `${p.genre || ''}:${p.premise || ''}`)
                ]);
                const extra = getFallbackFinalRoundPrompts(
                    game.language,
                    numBattles - promptsForThisRound.length,
                    seenInBatch,
                    activeFinaleMode
                );
                promptsForThisRound = [...promptsForThisRound, ...extra];
            }
        } else {
            promptsForThisRound = game.preGeneratedBattlePrompts;
        }

        if (gracePromise) {
            await gracePromise;
        }
    } finally {
        game.acceptingLateQuestionPartials = false;
    }

    if (manager.getGame(game.id) !== game || game.phase !== 'preparing_battles' || (game.gameInstanceId || 1) !== expectedInstanceId) {
        console.log(`[Game ${game.id}] Aborting stale prepareBattlePhase before schedule.`);
        return;
    }

    roundService.finalizeMissingQuestionAnswers(game);

    generateBattleSchedule(game, promptsForThisRound, isFinalRound, activeFinaleMode);

    if (game.battleSchedule.length > 0) {
        const proceedToBattleGetReady = () => {
            const voLang = (game.language === 'ua' || game.language === 'uk') ? 'uk' : 'en';
            helpers.playSoundOnClients(io, game, `vo_battle_incoming_${voLang}`);
            const duration = timerService.getTimerValue(game, BATTLE_GET_READY_SECONDS, SLOWPOKE_BATTLE_GET_READY_SECONDS);
            timerService.startPhaseTimer(io, game, 'battle_get_ready', duration, startBattleAnsweringPhase);
        };

        try {
            console.log(`[Game ${game.id}] ⚡ Generating word banks for battle schedule...`);
            const { battleScheduleWithBanks, updatedPlayerSeenChunks } = await generateWordBanks(game);
            if (manager.getGame(game.id) !== game || game.phase !== 'preparing_battles' || (game.gameInstanceId || 1) !== expectedInstanceId) {
                console.log(`[Game ${game.id}] Aborting stale prepareBattlePhase after word banks.`);
                return;
            }
            game.battleSchedule = battleScheduleWithBanks;
            game.playerSeenChunks = updatedPlayerSeenChunks;
            console.log(`[Game ${game.id}] Word banks generated successfully.`);
            proceedToBattleGetReady();
        } catch (error) {
            console.error(`[Game ${game.id}] Word bank generation failed, recovering with emergency word banks:`, error);
            if (manager.getGame(game.id) !== game || game.phase !== 'preparing_battles' || (game.gameInstanceId || 1) !== expectedInstanceId) {
                return;
            }
            game.battleSchedule = buildEmergencyWordBanks(game);
            proceedToBattleGetReady();
        }
    } else {
        console.log(`[Game ${game.id}] No battles scheduled. Advancing round.`);
        roundService.startNextRound(io, game);
    }
}

export function finalizeMissingBattleAnswers(game) {
    if (!game?.battleSchedule) return;
    game.battleSchedule.forEach(battle => {
        if (!battle.answerTileIds) battle.answerTileIds = {};
        battle.competitors.forEach(cId => {
            if (!battle.answers[cId]) {
                const isFinal = !!battle.genre;
                const partial = game.partialAnswers?.[`b-${battle.id}-${cId}`];
                const resolved = partial ? resolveBattleSubmission(game, battle, cId, partial, { allowPartialMultiLine: true }) : null;
                if (resolved) {
                    battle.answers[cId] = resolved.answer;
                    if (resolved.tileIds) {
                        battle.answerTileIds[cId] = resolved.tileIds;
                    }
                    recordPlayerUsedBundles(game, cId, resolved.usedBundles);
                } else if (isFinal) {
                    battle.answers[cId] = { title: TIMEOUT_ANSWER_PLACEHOLDER, tagline: '' };
                } else {
                    battle.answers[cId] = TIMEOUT_ANSWER_PLACEHOLDER;
                }
            }
        });
    });
}

export function expireBattleAnsweringPhase(io, game) {
    finalizeMissingBattleAnswers(game);
    startVotingGetReadyPhase(io, game);
}

export function startBattleAnsweringPhase(io, game) {
    const isFinalRound = game.currentRound === QUESTIONS_PER_ROUND.length;
    const battlesPerPlayer = 2;

    let timePerBattle;
    if (game.slowpokeMode) {
        timePerBattle = isFinalRound ? SLOWPOKE_FINAL_BATTLE_SECONDS_PER_ANSWER : SLOWPOKE_SECONDS_PER_BATTLE_ANSWER;
    } else {
        timePerBattle = isFinalRound ? FINAL_BATTLE_SECONDS_PER_ANSWER : SECONDS_PER_BATTLE_ANSWER;
    }

    const duration = timePerBattle * battlesPerPlayer;

    timerService.startPhaseTimer(io, game, 'battle_answering', duration, expireBattleAnsweringPhase);
}

export function startVotingGetReadyPhase(io, game) {
    if (game.phase !== 'battle_answering') return;
    finalizeMissingBattleAnswers(game);
    game.currentVotingBattleIndex = 0; // Reset for the new round of voting.
    const voLang = (game.language === 'ua' || game.language === 'uk') ? 'uk' : 'en';
    helpers.playSoundOnClients(io, game, `vo_voting_starts_${voLang}`);
    const duration = timerService.getTimerValue(game, VOTING_GET_READY_SECONDS, SLOWPOKE_VOTING_GET_READY_SECONDS);
    timerService.startPhaseTimer(io, game, 'voting_get_ready', duration, startVotingPhase);
}

export function startVotingPhase(io, game) {
    if (!game || (game.phase !== 'voting_get_ready' && game.phase !== 'battle_result_reveal')) return;

    const currentBattle = game.battleSchedule[game.currentVotingBattleIndex];
    if (currentBattle) {
        const answeredCompetitors = currentBattle.competitors.filter(cId => {
            const ans = currentBattle.answers[cId];
            return ans && ans !== TIMEOUT_ANSWER_PLACEHOLDER && (!ans.title || ans.title !== TIMEOUT_ANSWER_PLACEHOLDER);
        });

        const eligibleVoters = (game.players || []).filter(
            p => p.socketId !== null && !(currentBattle.competitors || []).includes(p.id)
        );

        if (answeredCompetitors.length <= 1 || eligibleVoters.length === 0) {
            console.log(`[Game ${game.id}] Auto-event for battle ${currentBattle.id} (${answeredCompetitors.length}/${currentBattle.competitors.length} answered, ${eligibleVoters.length} eligible voters). Skipping vote.`);
            processVoteAndStartReveal(io, game, answeredCompetitors.length === 1);
            return;
        }
    }

    const isFinalRound = game.currentRound === QUESTIONS_PER_ROUND.length;
    const secondsPerVote = timerService.getTimerValue(
        game,
        isFinalRound ? FINAL_BATTLE_SECONDS_PER_VOTE : SECONDS_PER_VOTE,
        isFinalRound ? SLOWPOKE_FINAL_BATTLE_SECONDS_PER_VOTE : SLOWPOKE_SECONDS_PER_VOTE
    );

    timerService.startPhaseTimer(io, game, 'battle_voting', secondsPerVote, (io, g) => processVoteAndStartReveal(io, g, false));
}

export function processVoteAndStartReveal(io, game, isAutoWin = false) {
    if (!game) return;
    const validPhases = ['battle_voting', 'voting_get_ready', 'battle_result_reveal'];
    if (!validPhases.includes(game.phase)) return;

    timerService.clearPhaseTimer(game);

    const currentBattle = game.battleSchedule[game.currentVotingBattleIndex];
    if (currentBattle) {
        calculateBattlePoints(game, currentBattle);
    }

    const isFinalRound = game.currentRound === QUESTIONS_PER_ROUND.length;
    const isLastBattle = Array.isArray(game.battleSchedule)
        && game.battleSchedule.length > 0
        && game.currentVotingBattleIndex === game.battleSchedule.length - 1;
    if (isFinalRound && isLastBattle) {
        startFinaleBonusGeneration(game);
    }

    const competitorCount = currentBattle?.competitors?.length || 2;
    const duration = getBattleRevealDurationSeconds(competitorCount, Boolean(game.slowpokeMode), isAutoWin);
    timerService.startPhaseTimer(io, game, 'battle_result_reveal', duration, advanceToNextBattleOrRound);
}

export function advanceToNextBattleOrRound(io, game) {
    if (!game || game.phase !== 'battle_result_reveal') return;

    game.currentVotingBattleIndex++;

    if (game.currentVotingBattleIndex < game.battleSchedule.length) {
        startVotingPhase(io, game);
    } else {
        roundService.startNextRound(io, game);
    }
}
