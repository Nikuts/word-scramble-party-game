import { Worker } from 'worker_threads';
import { fileURLToPath } from 'url';
import path from 'path';
import { FALLBACK_WORDS } from '../fallback/index.js';
import * as helpers from '../helpers.js';
import { generateWordBanksDirectly, GUARANTEED_PUNCTUATION } from './wordBankEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const workerPath = path.resolve(__dirname, '../workers/wordBankWorker.js');

/**
 * Generates word banks for battles with sub-millisecond execution and worker fallback.
 * @param {object} game The game object.
 * @returns {Promise<object>} A promise that resolves with the battle schedule and updated seen chunks.
 */
export async function generateWordBanks(game) {
    try {
        const result = generateWordBanksDirectly({
            language: game.language,
            players: game.players.map(p => ({ id: p.id, name: p.name })),
            playerAnswers: game.playerAnswers,
            answerHistory: game.answerHistory,
            battleSchedule: game.battleSchedule,
            playerSeenChunks: game.playerSeenChunks,
            preGeneratedFallbackWords: game.preGeneratedFallbackWords,
            currentRound: game.currentRound,
            battleHistory: game.battleHistory || [],
            playerUsedBundles: game.playerUsedBundles || {}
        });
        return result;
    } catch (directError) {
        console.warn(`[Game ${game.id}] Direct word bank generation encountered error, falling back to worker:`, directError);
        return generateWordBanksWithWorker(game);
    }
}

let warmWordBankWorker = null;
let nextWorkerRequestId = 1;
const pendingWorkerRequests = new Map();

function resetWarmWorkerWithError(error) {
    const worker = warmWordBankWorker;
    warmWordBankWorker = null;
    for (const [reqId, entry] of pendingWorkerRequests.entries()) {
        clearTimeout(entry.timeoutId);
        pendingWorkerRequests.delete(reqId);
        entry.reject(error);
    }
    if (worker) {
        try { worker.terminate().catch(() => {}); } catch {}
    }
}

function getWarmWordBankWorker() {
    if (warmWordBankWorker) return warmWordBankWorker;

    const worker = new Worker(workerPath);
    if (typeof worker.unref === 'function') {
        worker.unref();
    }

    worker.on('message', (msg) => {
        if (!msg || typeof msg.requestId !== 'number') return;
        const entry = pendingWorkerRequests.get(msg.requestId);
        if (!entry) return;
        clearTimeout(entry.timeoutId);
        pendingWorkerRequests.delete(msg.requestId);

        if (msg.error) {
            entry.reject(new Error(msg.error));
        } else {
            entry.resolve({
                battleScheduleWithBanks: msg.result.battleScheduleWithBanks,
                updatedPlayerSeenChunks: msg.result.updatedPlayerSeenChunks
            });
        }
    });

    worker.on('error', (err) => {
        if (warmWordBankWorker === worker) {
            resetWarmWorkerWithError(err);
        }
    });

    worker.on('exit', (code) => {
        if (warmWordBankWorker === worker) {
            resetWarmWorkerWithError(new Error(`Worker stopped with exit code ${code}`));
        }
    });

    warmWordBankWorker = worker;
    return worker;
}

export function terminateWordBankWorker() {
    const worker = warmWordBankWorker;
    warmWordBankWorker = null;
    for (const [reqId, entry] of pendingWorkerRequests.entries()) {
        clearTimeout(entry.timeoutId);
        pendingWorkerRequests.delete(reqId);
        entry.reject(new Error('Word bank worker terminated'));
    }
    if (worker) {
        return worker.terminate().catch(() => {});
    }
    return Promise.resolve();
}

/**
 * Offloads word bank generation to a persistent reusable worker thread.
 * @param {object} game The game object.
 * @returns {Promise<object>}
 */
export function generateWordBanksWithWorker(game) {
    return new Promise((resolve, reject) => {
        const worker = getWarmWordBankWorker();
        const requestId = nextWorkerRequestId++;
        const payload = {
            language: game.language,
            players: (game.players || []).map(p => ({ id: p.id, name: p.name })),
            playerAnswers: game.playerAnswers,
            answerHistory: game.answerHistory,
            battleSchedule: game.battleSchedule,
            playerSeenChunks: game.playerSeenChunks,
            preGeneratedFallbackWords: game.preGeneratedFallbackWords,
            currentRound: game.currentRound,
            battleHistory: game.battleHistory || [],
            playerUsedBundles: game.playerUsedBundles || {}
        };

        const timeoutId = setTimeout(() => {
            if (!pendingWorkerRequests.has(requestId)) return;
            resetWarmWorkerWithError(new Error('Word bank worker timed out after 5000ms'));
        }, 5000);

        pendingWorkerRequests.set(requestId, { resolve, reject, timeoutId });
        try {
            worker.postMessage({ requestId, payload });
        } catch (err) {
            clearTimeout(timeoutId);
            pendingWorkerRequests.delete(requestId);
            reject(err);
        }
    });
}

/**
 * Builds minimal emergency fallback word banks if both direct engine and worker fail.
 * @param {object} game
 * @returns {Array<object>}
 */
export function buildEmergencyWordBanks(game) {
    const langKey = (game?.language === 'ua' || game?.language === 'uk') ? 'uk' : 'en';
    const rawPool = FALLBACK_WORDS[langKey] || FALLBACK_WORDS.en || [];
    const emergencyWords = [];
    const seen = new Set();
    for (const entry of rawPool) {
        const phrase = Array.isArray(entry) ? entry.join(' ') : String(entry || '');
        for (const tok of helpers.tokenizeText(phrase)) {
            const lower = tok.toLowerCase();
            if (!seen.has(lower)) {
                seen.add(lower);
                emergencyWords.push(tok);
            }
            if (emergencyWords.length >= 25) break;
        }
        if (emergencyWords.length >= 25) break;
    }

    return (game.battleSchedule || []).map(battle => {
        const promptTokens = helpers.tokenizeText(battle.prompt || '').map((tok, idx) => ({
            id: `p_${idx}`,
            text: tok,
            source: 'prompt'
        }));
        const wordBanks = {};
        (battle.competitors || []).forEach(cId => {
            const bank = emergencyWords.map((tok, idx) => ({
                id: `b_${idx}`,
                text: tok,
                authorId: null,
                source: 'fallback',
                tier: 3,
                bundleId: null
            }));
            GUARANTEED_PUNCTUATION.forEach((punc, pIdx) => {
                bank.push({
                    id: `b_${emergencyWords.length + pIdx}`,
                    text: punc,
                    authorId: null,
                    source: 'punctuation',
                    tier: 4,
                    bundleId: null
                });
            });
            wordBanks[cId] = bank;
        });
        return {
            ...battle,
            promptTokens,
            wordBanks
        };
    });
}
