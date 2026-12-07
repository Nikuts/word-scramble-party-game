// game/helpers.js
import os from 'os';
import crypto from 'crypto';
import { getGame } from './manager.js';
import { tokenizeText, formatAnswerText } from '../shared/textUtils.js';

export { tokenizeText, formatAnswerText };

// --- Network Helpers ---
const PREFERRED_IFACE_REGEX = /^(wi-?fi|wlan|en0|eth0|ethernet)/i;
const VIRTUAL_IFACE_REGEX = /(vethernet|wsl|hyper-v|docker|vbox|vmware|virtual|tailscale|wireguard|zerotier|hamachi|tun|tap|utun|wg\d|br-|bridge|nordlynx)/i;

function isPrivate172(ip) {
    const parts = ip.split('.');
    if (parts[0] !== '172') return false;
    const second = Number(parts[1]);
    return second >= 16 && second <= 31;
}

export function selectBestLocalIpAddress(interfaces) {
    if (!interfaces || typeof interfaces !== 'object') return 'localhost';
    let bestIp = null;
    let bestScore = -Infinity;

    for (const name of Object.keys(interfaces)) {
        const list = interfaces[name];
        if (!Array.isArray(list)) continue;
        for (const iface of list) {
            if (!iface || (iface.family !== 'IPv4' && iface.family !== 4) || iface.internal || !iface.address) {
                continue;
            }
            const ip = iface.address;
            let score = 5;
            if (ip.startsWith('192.168.')) score = 30;
            else if (ip.startsWith('10.')) score = 20;
            else if (isPrivate172(ip)) score = 10;

            if (PREFERRED_IFACE_REGEX.test(name)) score += 25;
            if (VIRTUAL_IFACE_REGEX.test(name)) score -= 50;

            if (score > bestScore) {
                bestScore = score;
                bestIp = ip;
            }
        }
    }
    return bestIp || 'localhost';
}

export function getLocalIpAddress() {
    return selectBestLocalIpAddress(os.networkInterfaces());
}

/**
 * Shuffles an array in-place using the Fisher-Yates (aka Knuth) algorithm.
 * This is more reliable and performant than `array.sort(() => 0.5 - Math.random())`.
 * @param {Array} array The array to shuffle.
 */
export function shuffleArray(array) {
  let currentIndex = array.length, randomIndex;

  // While there remain elements to shuffle.
  while (currentIndex > 0) {
    // Pick a remaining element.
    randomIndex = Math.floor(Math.random() * currentIndex);
    currentIndex--;

    // And swap it with the current element.
    [array[currentIndex], array[randomIndex]] = [
      array[randomIndex], array[currentIndex]];
  }

  return array;
}


// --- ID and Token Generation (Cryptographically Secure) ---
const GAME_ID_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

export function generateGameId() {
    let id = '';
    for (let i = 0; i < 4; i++) {
        id += GAME_ID_CHARS[crypto.randomInt(0, GAME_ID_CHARS.length)];
    }
    return id;
}

export function generatePlayerId() {
    return crypto.randomBytes(6).toString('hex');
}

export function generatePlayerToken() {
    return crypto.randomBytes(24).toString('hex');
}

// --- Socket Identity & Authorization Helpers ---
export function bindSocketToGame(socket, gameId, { playerId = null, isHostDisplay = false } = {}) {
    if (!socket) return;
    socket.data = socket.data || {};
    socket.data.gameId = gameId;
    if (playerId) socket.data.playerId = playerId;
    if (isHostDisplay) socket.data.isHostDisplay = true;
}

/**
 * Resolves the authenticated player for a socket connection.
 * Never trusts a client-supplied playerId if it conflicts with the socket's bound player.
 */
export function getAuthenticatedPlayer(game, socket, fallbackPlayerId = null) {
    if (!game || !Array.isArray(game.players)) return null;

    if (socket?.data?.playerId) {
        const boundPlayer = game.players.find(p => p.id === socket.data.playerId);
        if (boundPlayer && (!socket.id || !boundPlayer.socketId || boundPlayer.socketId === socket.id)) {
            if (fallbackPlayerId && fallbackPlayerId !== boundPlayer.id) return null;
            return boundPlayer;
        }
        return null;
    }

    if (socket?.id) {
        const socketPlayer = game.players.find(p => p.socketId === socket.id);
        if (!socketPlayer) return null;
        if (fallbackPlayerId && fallbackPlayerId !== socketPlayer.id) return null;
        return socketPlayer;
    }

    // Fallback only for headless unit tests that pass a bare mock socket `{}`
    if (fallbackPlayerId) {
        return game.players.find(p => p.id === fallbackPlayerId) || null;
    }
    return null;
}

/**
 * Checks whether the socket is either the Host TV Display or the designated Host Player.
 */
export function isHostOrHostDisplay(game, socket) {
    if (!game) return false;
    if (socket?.data?.isHostDisplay && (!socket.id || game.hostDisplaySocketId === socket.id)) {
        return true;
    }
    if (socket?.id && game.hostDisplaySocketId === socket.id) {
        return true;
    }
    const player = getAuthenticatedPlayer(game, socket);
    return Boolean(player?.isHost);
}

// --- Game State Management Helpers ---

/**
 * Creates a "clean" version of the game state suitable for sending to clients.
 * This function uses an "allowlist" approach, explicitly building a new object
 * with only the properties that are safe and necessary for the client.
 * @param {object} game The full game state object from the server.
 * @returns {object} A sanitized game state object ready for JSON stringification.
 */
function sanitizePlayerAnswersForViewer(game, viewer) {
    const rawPlayerAnswers = game.playerAnswers || {};
    const isPlayer = viewer?.role === 'player' && Boolean(viewer.playerId);

    if (isPlayer) {
        const myData = rawPlayerAnswers[viewer.playerId];
        return myData ? { [viewer.playerId]: myData } : {};
    }

    // Host display only needs progress counts (total questions vs answered questions)
    const hostPlayerAnswers = {};
    Object.entries(rawPlayerAnswers).forEach(([pId, pa]) => {
        if (!pa) return;
        hostPlayerAnswers[pId] = {
            submittedAll: Boolean(pa.submittedAll),
            questions: (pa.questions || []).map(q => ({
                id: q.id,
                answer: Boolean(q.answer)
            }))
        };
    });
    return hostPlayerAnswers;
}

function buildVotingProjection(game) {
    const schedule = game.battleSchedule || [];
    const activeIndex = game.currentVotingBattleIndex;
    let activeShared = null;
    let activeCompetitorSet = null;
    let activeBattleVotes = null;

    const stubs = schedule.map((b, index) => {
        if (index === activeIndex) {
            const optionOrder = b.optionOrder || b.competitors || [];
            const votingOptions = optionOrder.map((cId, idx) => ({
                optionId: `opt_${idx}`,
                answer: b.answers?.[cId]
            }));
            const anonymousAnswers = {};
            votingOptions.forEach(opt => {
                anonymousAnswers[opt.optionId] = opt.answer;
            });
            const eligibleVoters = (game.players || []).filter(p => !(b.competitors || []).includes(p.id) && (p.socketId !== null || b.votes?.[p.id]));
            const totalVoters = eligibleVoters.length;
            const votedCount = eligibleVoters.filter(p => Boolean(b.votes?.[p.id])).length;
            activeCompetitorSet = new Set(b.competitors || []);
            activeBattleVotes = b.votes || {};
            activeShared = {
                id: b.id,
                formatConfig: b.formatConfig,
                finaleMode: b.finaleMode || b.formatConfig?.finaleMode || null,
                prompt: b.prompt,
                genre: b.genre,
                premise: b.premise,
                competitorCount: (b.competitors || []).length,
                votingOptions,
                votedCount,
                totalVoters,
                competitors: [],
                answers: anonymousAnswers,
                wordBanks: {},
                promptTokens: []
            };
        }
        return {
            id: b.id,
            competitors: [],
            promptTokens: [],
            wordBanks: {},
            answers: {},
            votes: {}
        };
    });

    return { stubs, activeIndex, activeShared, activeCompetitorSet, activeBattleVotes };
}

function buildRevealBattleSchedule(game) {
    const schedule = game.battleSchedule || [];
    return schedule.map((b, index) => {
        if (index !== game.currentVotingBattleIndex) {
            return {
                id: b.id,
                competitors: [],
                promptTokens: [],
                wordBanks: {},
                answers: {},
                votes: {}
            };
        }
        return {
            id: b.id,
            competitors: b.competitors || [],
            formatConfig: b.formatConfig,
            finaleMode: b.finaleMode || b.formatConfig?.finaleMode || null,
            prompt: b.prompt,
            genre: b.genre,
            premise: b.premise,
            answers: b.answers || {},
            votes: b.votes || {},
            winnerId: b.winnerId || null,
            pointsAwarded: b.pointsAwarded || {},
            scoreBreakdown: b.scoreBreakdown || {},
            annotatedAnswers: b.annotatedAnswers || {},
            royalties: b.royalties || [],
            wordBanks: {},
            promptTokens: []
        };
    });
}

function sanitizeBattleScheduleForViewer(game, viewer, precomputed = null) {
    const schedule = game.battleSchedule || [];
    if (schedule.length === 0) return [];

    const phase = game.phase;
    const isPlayer = viewer?.role === 'player' && Boolean(viewer.playerId);
    const playerId = isPlayer ? viewer.playerId : null;

    if (phase === 'battle_get_ready' || phase === 'battle_answering') {
        if (isPlayer) {
            return schedule.map(b => {
                if (b.competitors?.includes(playerId)) {
                    const promptTokens = (b.promptTokens || []).map((t, idx) =>
                        typeof t === 'object' && t !== null
                            ? { id: t.id || `p_${idx}`, text: t.text }
                            : { id: `p_${idx}`, text: String(t) }
                    );
                    const myBank = (b.wordBanks?.[playerId] || []).map((t, idx) =>
                        typeof t === 'object' && t !== null
                            ? { id: t.id || `b_${idx}`, text: t.text }
                            : { id: `b_${idx}`, text: String(t) }
                    );
                    const myAnswers = b.answers?.[playerId] ? { [playerId]: b.answers[playerId] } : {};
                    return {
                        id: b.id,
                        competitors: b.competitors || [],
                        formatConfig: b.formatConfig,
                        finaleMode: b.finaleMode || b.formatConfig?.finaleMode || null,
                        prompt: b.prompt,
                        genre: b.genre,
                        premise: b.premise,
                        promptTokens,
                        wordBanks: { [playerId]: myBank },
                        answers: myAnswers,
                        votes: {}
                    };
                }
                return {
                    id: b.id,
                    competitors: b.competitors || [],
                    formatConfig: b.formatConfig,
                    finaleMode: b.finaleMode || b.formatConfig?.finaleMode || null,
                    prompt: b.prompt,
                    genre: b.genre,
                    premise: b.premise,
                    promptTokens: [],
                    wordBanks: {},
                    answers: {},
                    votes: {}
                };
            });
        }

        // Host display during battle_get_ready / battle_answering: only boolean progress flags
        return schedule.map(b => {
            const answeredFlags = {};
            (b.competitors || []).forEach(cId => {
                if (b.answers?.[cId]) answeredFlags[cId] = true;
            });
            return {
                id: b.id,
                competitors: b.competitors || [],
                formatConfig: b.formatConfig,
                finaleMode: b.finaleMode || b.formatConfig?.finaleMode || null,
                prompt: b.prompt,
                genre: b.genre,
                premise: b.premise,
                promptTokens: [],
                wordBanks: {},
                answers: answeredFlags,
                votes: {}
            };
        });
    }

    if (phase === 'voting_get_ready' || phase === 'battle_voting') {
        const projection = precomputed?.votingProjection || buildVotingProjection(game);
        const { stubs, activeIndex, activeShared, activeCompetitorSet, activeBattleVotes } = projection;
        return stubs.map((stub, index) => {
            if (index !== activeIndex || !activeShared) {
                return stub;
            }
            const isCompetitor = isPlayer ? Boolean(activeCompetitorSet?.has(playerId)) : false;
            const hasVoted = isPlayer ? Boolean(activeBattleVotes?.[playerId]) : false;
            return {
                ...activeShared,
                isCompetitor,
                hasVoted,
                votes: hasVoted && playerId ? { [playerId]: true } : {}
            };
        });
    }

    if (phase === 'battle_result_reveal') {
        return precomputed?.revealBattleSchedule || buildRevealBattleSchedule(game);
    }

    return [];
}

function sanitizeBattleHistoryForViewer(game) {
    if (game.phase !== 'results') return [];
    return (game.battleHistory || []).map(b => ({
        id: b.id,
        competitors: b.competitors || [],
        formatConfig: b.formatConfig,
        finaleMode: b.finaleMode || b.formatConfig?.finaleMode || null,
        prompt: b.prompt,
        genre: b.genre,
        premise: b.premise,
        answers: b.answers || {},
        votes: b.votes || {},
        winnerId: b.winnerId || null,
        pointsAwarded: b.pointsAwarded || {},
        scoreBreakdown: b.scoreBreakdown || {},
        annotatedAnswers: b.annotatedAnswers || {},
        royalties: b.royalties || []
    }));
}

function computeRemainingTimerSeconds(game) {
    if (!game) return 0;
    if (game.isPaused) {
        return Math.max(0, Math.round((game.pausedRemainingMs || 0) / 1000));
    }
    if (!game.phaseEndTime) return 0;
    return Math.max(0, Math.round((game.phaseEndTime - Date.now()) / 1000));
}

export function getSanitizedGameState(game, viewer = { role: 'hostDisplay' }, precomputed = null) {
    if (!game) return null;

    // Sanitize players first, removing sensitive tokens.
    const sanitizedPlayers = precomputed?.sanitizedPlayers || (game.players || []).map(p => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        socketId: p.socketId,
        isAway: Boolean(!p.socketId && p.isAway),
        score: p.score,
        isHost: p.isHost,
        hasUsedTimeBoost: !!p.hasUsedTimeBoost,
    }));
    
    // Calculate remaining time on the server to be the source of truth.
    // If paused, preserve the frozen pausedRemainingMs countdown.
    const remainingTime = precomputed?.remainingTime !== undefined
        ? precomputed.remainingTime
        : computeRemainingTimerSeconds(game);

    const isPlayerViewer = viewer?.role === 'player' && Boolean(viewer.playerId);
    const isHostDisplayViewer = viewer?.role === 'hostDisplay';
    const showPosterPhase = game.phase === 'finale_spotlight' || game.phase === 'results';

    // Explicitly build the state object that will be sent to clients.
    const sanitizedGame = {
        id: game.id,
        serverIP: game.serverIP,
        language: game.language,
        phase: game.phase,
        isPaused: game.isPaused,
        currentRound: game.currentRound,
        finalRoundMode: game.finalRoundMode || null,
        currentVotingBattleIndex: game.currentVotingBattleIndex,
        phaseTimer: remainingTime, // This is the calculated countdown value
        // We don't send phaseEndTime to the client, they only need the countdown.
        theme: game.theme,
        colorTheme: game.colorTheme,
        sillyMode: game.sillyMode,
        is18PlusMode: game.is18PlusMode,
        slowpokeMode: game.slowpokeMode,
        tvMode: Boolean(game.tvMode),
        musicMuted: Boolean(game.musicMuted),
        soundsOnHostOnly: game.soundsOnHostOnly,
        isGeneratingThemes: game.isGeneratingThemes,
        geminiApiErrorCount: game.geminiApiErrorCount, // For host player UI
        preGeneratedThemes: game.preGeneratedThemes,
        
        // Tailored per-viewer payloads (R3)
        players: sanitizedPlayers,
        playerAnswers: sanitizePlayerAnswersForViewer(game, viewer),
        battleSchedule: sanitizeBattleScheduleForViewer(game, viewer, precomputed),
        battleHistory: precomputed?.battleHistory ?? sanitizeBattleHistoryForViewer(game),
        superlatives: game.superlatives || null,
        finalePoster: showPosterPhase ? (game.finalePoster || null) : null,
        finaleSpotlightDuration: game.phase === 'finale_spotlight' ? (game.finaleSpotlightDuration || 14) : null,
        spotlightRoasts: game.phase === 'finale_spotlight' ? (game.matchRoast?.spotlightCards || []) : [],
        personalRoast: (game.phase === 'results' && isPlayerViewer)
            ? (game.matchRoast?.byPlayerId?.[viewer.playerId] || null)
            : null,
        finaleTts: (game.phase === 'finale_spotlight' && isHostDisplayViewer && game.finaleTtsAudio?.clipId)
            ? {
                clipId: game.finaleTtsAudio.clipId,
                url: `/api/games/${game.id}/audio/${game.finaleTtsAudio.clipId}`,
                voice: game.finaleTtsAudio.voice,
                model: game.finaleTtsAudio.model,
                durationSec: game.finaleTtsAudio.durationSec
            }
            : null,
    };

    return sanitizedGame;
}


export function broadcastGameState(io, gameId) {
    const game = getGame(gameId);
    if (!game) return;

    const isVotingPhase = game.phase === 'voting_get_ready' || game.phase === 'battle_voting';
    const isRevealPhase = game.phase === 'battle_result_reveal';
    const precomputed = {
        sanitizedPlayers: (game.players || []).map(p => ({
            id: p.id,
            name: p.name,
            avatar: p.avatar,
            socketId: p.socketId,
            isAway: Boolean(!p.socketId && p.isAway),
            score: p.score,
            isHost: p.isHost,
            hasUsedTimeBoost: !!p.hasUsedTimeBoost,
        })),
        remainingTime: computeRemainingTimerSeconds(game),
        battleHistory: game.phase === 'results' ? sanitizeBattleHistoryForViewer(game) : [],
        ...(isVotingPhase ? { votingProjection: buildVotingProjection(game) } : {}),
        ...(isRevealPhase ? { revealBattleSchedule: buildRevealBattleSchedule(game) } : {})
    };

    let sentAny = false;
    if (game.hostDisplaySocketId) {
        const hostState = getSanitizedGameState(game, { role: 'hostDisplay' }, precomputed);
        io.to(game.hostDisplaySocketId).emit('game-state-update', hostState);
        sentAny = true;
    }

    (game.players || []).forEach(p => {
        if (p.socketId) {
            const playerState = getSanitizedGameState(game, { role: 'player', playerId: p.id }, precomputed);
            io.to(p.socketId).emit('game-state-update', playerState);
            sentAny = true;
        }
    });

    if (!sentAny) {
        const defaultState = getSanitizedGameState(game, { role: 'hostDisplay' }, precomputed);
        io.to(gameId).emit('game-state-update', defaultState);
    }
}

export function broadcastTimerTick(io, gameId) {
    const game = getGame(gameId);
    if (!game) return;
    const remainingTime = computeRemainingTimerSeconds(game);
    io.to(gameId).emit('timer-tick', { phaseTimer: remainingTime, phase: game.phase });
}

/**
 * Emits a 'play-sound' event to the appropriate clients based on game config.
 * @param {import('socket.io').Server} io The Socket.IO server instance.
 * @param {object} game The game object.
 * @param {string} soundId The ID of the sound to play.
 */
export function playSoundOnClients(io, game, soundId) {
    if (game.soundsOnHostOnly) {
        if (game.hostDisplaySocketId) {
            io.to(game.hostDisplaySocketId).emit('play-sound', { soundId });
        }
    } else {
        io.to(game.id).emit('play-sound', { soundId });
    }
}

export function assignHostPlayer(game) {
    if (game.players.length > 0) {
        const currentHost = game.players.find(p => p.isHost);
        // Find connected players
        const connectedPlayers = game.players.filter(p => p.socketId);

        // If there are no connected players, do nothing.
        if (connectedPlayers.length === 0) {
            if(currentHost) currentHost.isHost = false; // no host if no one is connected
            return;
        };

        // If the current host is disconnected OR there's no host, assign a new one.
        if (!currentHost || !currentHost.socketId) {
            // Demote the old host if they exist
            if(currentHost) currentHost.isHost = false;
            // Promote the first connected player
            const newHost = connectedPlayers[0];
            if (newHost) {
                newHost.isHost = true;
                console.log(`[Game ${game.id}] New host assigned: ${newHost.name}`);
            }
        }
    }
}

// --- Text Processing Helpers (re-exported from shared/textUtils.js above) ---

const BALANCED_SPLIT_BOUNDARY_WORDS = new Set([
    'in', 'on', 'at', 'to', 'for', 'with', 'from', 'into', 'about', 'that', 'who', 'without',
    'в', 'у', 'на', 'до', 'від', 'з', 'із', 'за', 'про', 'під', 'над', 'через', 'без', 'що', 'який', 'де', 'як'
]);

function splitLongClauseBalanced(words) {
    if (words.length <= 8) {
        return [words.join(' ')];
    }
    const mid = Math.ceil(words.length / 2);
    const minSplit = Math.max(3, mid - 2);
    const maxSplit = Math.min(words.length - 3, mid + 2);
    let splitIdx = mid;

    for (let offset = 0; offset <= 2; offset++) {
        const candidates = offset === 0 ? [mid] : [mid - offset, mid + offset];
        const match = candidates.find(idx => {
            if (idx < minSplit || idx > maxSplit) return false;
            const cleanWord = words[idx].replace(/^[.,!?;:—–"()\[\]{}-]+|[.,!?;:—–"()\[\]{}-]+$/gu, '').toLowerCase();
            return BALANCED_SPLIT_BOUNDARY_WORDS.has(cleanWord);
        });
        if (match !== undefined) {
            splitIdx = match;
            break;
        }
    }

    return [
        ...splitLongClauseBalanced(words.slice(0, splitIdx)),
        ...splitLongClauseBalanced(words.slice(splitIdx))
    ];
}

/** Helper function to split text into sentence and clause-like chunks. */
export function getChunksFromText(text) {
    if (!text) return [];
    
    // Split by major punctuation boundaries first (. ! ? , ; : em-dash newline)
    const preliminaryChunks = text.split(/(?<=[.!?,;:—–\n])\s+/);
    
    const finalChunks = [];
    preliminaryChunks.forEach(chunk => {
        const trimmedChunk = chunk.trim();
        if (!trimmedChunk) return;

        // Also split within the chunk if it contains strong subordinate conjunctions
        // using Unicode-aware boundary (?=[^\p{L}\p{N}]|$) to handle Cyrillic and English conjunctions
        const subParts = trimmedChunk.split(/\s+(?=(?:because|although|however|when|while|бо|тому що|якщо|коли|хоча|але)(?:[^\p{L}\p{N}]|$))/iu);

        const splitParts = [];
        subParts.forEach(subPart => {
            const subWords = subPart.trim().split(/\s+/).filter(Boolean);
            if (subWords.length >= 5) {
                const coordParts = subPart.split(/\s+(?=(?:and|but|so|or|і|та|й|або|зате)(?:[^\p{L}\p{N}]|$))/iu);
                if (
                    coordParts.length > 1 &&
                    coordParts.every(cp => cp.replace(/^[.,!?;:—–"()\[\]{}-]+|[.,!?;:—–"()\[\]{}-]+$/gu, '').trim().split(/\s+/).filter(Boolean).length >= 2)
                ) {
                    splitParts.push(...coordParts);
                    return;
                }
            }
            splitParts.push(subPart);
        });

        splitParts.forEach(part => {
            const cleanChunk = part.replace(/^[.,!?;:—–"()\[\]{}-]+\s*|\s*[.,!?;:—–"()\[\]{}-]+$/gu, '').trim();
            if (!cleanChunk) return;

            const words = cleanChunk.split(/\s+/).filter(w => w.length > 0);
            if (words.length > 8) {
                splitLongClauseBalanced(words).forEach(subChunk => {
                    if (subChunk.trim().length > 0) {
                        finalChunks.push(subChunk.trim());
                    }
                });
            } else {
                finalChunks.push(cleanChunk);
            }
        });
    });

    return finalChunks.filter(c => c.length > 0);
}