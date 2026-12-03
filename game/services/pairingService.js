import * as helpers from '../helpers.js';
import { isStopwordOrConnector } from './wordBankEngine.js';
import {
    normalizeFinaleMode,
    getFinaleModeMeta,
    formatUsedFinalPromptKey,
    isFinalPromptUsed
} from '../../shared/finalRoundModes.js';

function getPairKey(idA, idB) {
    return idA < idB ? `${idA}|${idB}` : `${idB}|${idA}`;
}

export function generateBattlePairings(playerIds, roundNumber = 1, pairHistory = null) {
    if (!playerIds || playerIds.length < 2) return [];
    const N = playerIds.length;
    if (N === 2) {
        return [[playerIds[0], playerIds[1]], [playerIds[0], playerIds[1]]];
    }

    // If pairHistory is not provided and roundNumber > 1, derive cumulative pairHistory from previous rounds
    let effectiveHistory = pairHistory;
    if (!effectiveHistory) {
        effectiveHistory = {};
        for (let r = 1; r < roundNumber; r++) {
            const prevGroups = generateBattlePairings(playerIds, r, effectiveHistory);
            prevGroups.forEach(group => {
                for (let i = 0; i < group.length; i++) {
                    for (let j = i + 1; j < group.length; j++) {
                        const key = getPairKey(group[i], group[j]);
                        effectiveHistory[key] = (effectiveHistory[key] || 0) + 1;
                    }
                }
            });
        }
    }

    // For 3 to 8 players: 2-player duos (N battles), optimizing against effectiveHistory
    if (N < 9) {
        const appearances = new Array(N).fill(0);
        const opponents = Array.from({ length: N }, () => new Set());
        const groups = Array.from({ length: N }, () => []);

        let bestGroups = null;
        let bestScore = Infinity;

        const pairCost = (idxA, idxB) => {
            const count = effectiveHistory[getPairKey(playerIds[idxA], playerIds[idxB])] || 0;
            return count * count * 100 + count * 10;
        };

        function solveDuos(groupIdx, currentScore) {
            if (currentScore >= bestScore) return;
            if (groupIdx === N) {
                for (let i = 0; i < N; i++) {
                    if (appearances[i] !== 2) return;
                }
                bestScore = currentScore;
                bestGroups = groups.map(g => [...g]);
                return;
            }

            let pMin = -1;
            for (let i = 0; i < N; i++) {
                if (appearances[i] < 2) {
                    pMin = i;
                    break;
                }
            }
            if (pMin === -1) return;

            const minPartner = (groupIdx > 0 && groups[groupIdx - 1][0] === pMin)
                ? groups[groupIdx - 1][1] + 1
                : pMin + 1;

            const candidates = [];
            for (let p = minPartner; p < N; p++) {
                if (appearances[p] >= 2) continue;
                if (opponents[pMin].has(p)) continue;
                candidates.push({ p, cost: pairCost(pMin, p) });
            }

            candidates.sort((a, b) => a.cost - b.cost || a.p - b.p);

            for (const { p, cost } of candidates) {
                groups[groupIdx][0] = pMin;
                groups[groupIdx][1] = p;
                appearances[pMin]++;
                appearances[p]++;
                opponents[pMin].add(p);
                opponents[p].add(pMin);

                solveDuos(groupIdx + 1, currentScore + cost);

                appearances[pMin]--;
                appearances[p]--;
                opponents[pMin].delete(p);
                opponents[p].delete(pMin);

                if (bestScore === 0) return;
            }
        }

        solveDuos(0, 0);

        if (bestGroups) {
            return bestGroups.map(grp => grp.map(idx => playerIds[idx]));
        }
    }

    // For 9 players: 6 3-player trios (3-way brawls)
    // For 10+ players: switch to 4-player quads (4-way brawls) with trios for non-multiples of 4
    const totalSlots = 2 * N;
    let numQuads = 0;
    let numTrios = 0;
    let numDuos = 0;

    if (N === 9) {
        numTrios = 6;
        numQuads = 0;
    } else {
        if (totalSlots % 4 === 0) {
            numQuads = totalSlots / 4;
            numTrios = 0;
        } else {
            numTrios = 2;
            numQuads = (totalSlots - 6) / 4;
        }
    }

    const targetSizes = [
        ...Array(numQuads).fill(4),
        ...Array(numTrios).fill(3),
        ...Array(numDuos).fill(2)
    ];
    const totalGroups = targetSizes.length;

    const roundOffset = ((roundNumber - 1) * Math.max(1, Math.floor(N / 3))) % N;
    const rotatedPlayerIds = [];
    for (let i = 0; i < N; i++) {
        rotatedPlayerIds.push(playerIds[(i + roundOffset) % N]);
    }

    const edgeCountFor = (pid) => {
        let total = 0;
        for (let j = 0; j < N; j++) {
            const other = rotatedPlayerIds[j];
            if (other === pid) continue;
            total += (effectiveHistory[getPairKey(pid, other)] || 0);
        }
        return total;
    };
    const orderedPlayerIds = (numTrios > 0)
        ? rotatedPlayerIds
            .map((pid, idx) => ({ pid, idx, edges: edgeCountFor(pid) }))
            .sort((a, b) => a.edges - b.edges || a.idx - b.idx)
            .map(x => x.pid)
        : rotatedPlayerIds;

    const priorPairEdges = orderedPlayerIds.map(pid => edgeCountFor(pid));

    function solve(groupIndex, slotIndex, appearances, opponents, groups) {
        if (groupIndex === totalGroups) {
            for (let i = 0; i < N; i++) {
                if (appearances[i] !== 2) return null;
            }
            return groups;
        }

        const currentTarget = targetSizes[groupIndex];
        if (slotIndex === currentTarget) {
            return solve(groupIndex + 1, 0, appearances, opponents, groups);
        }

        const currentGroup = groups[groupIndex];
        const minP = slotIndex > 0
            ? currentGroup[slotIndex - 1] + 1
            : (groupIndex > 0 && targetSizes[groupIndex] === targetSizes[groupIndex - 1] ? groups[groupIndex - 1][0] : 0);

        const candidates = [];
        for (let p = minP; p < N; p++) {
            if (appearances[p] >= 2) continue;
            if (currentGroup.includes(p)) continue;

            let conflict = false;
            let historyCost = 0;
            for (const member of currentGroup) {
                if (opponents[p].has(member)) {
                    conflict = true;
                    break;
                }
                historyCost += (effectiveHistory[getPairKey(orderedPlayerIds[p], orderedPlayerIds[member])] || 0);
            }
            if (conflict) continue;
            candidates.push({ p, cost: historyCost, edges: priorPairEdges[p] });
        }

        if (slotIndex > 0) {
            candidates.sort((a, b) => {
                if (numTrios > 0 && currentTarget === 4 && a.edges !== b.edges) {
                    return a.edges - b.edges;
                }
                return a.cost - b.cost || a.p - b.p;
            });
        }

        for (const { p } of candidates) {
            currentGroup.push(p);
            appearances[p]++;
            for (const member of currentGroup) {
                if (member !== p) {
                    opponents[p].add(member);
                    opponents[member].add(p);
                }
            }

            const res = solve(groupIndex, slotIndex + 1, appearances, opponents, groups);
            if (res) return res;

            currentGroup.pop();
            appearances[p]--;
            for (const member of currentGroup) {
                opponents[p].delete(member);
                opponents[member].delete(p);
            }
        }

        return null;
    }

    const appearances = new Array(N).fill(0);
    const opponents = Array.from({ length: N }, () => new Set());
    const groups = Array.from({ length: totalGroups }, () => []);

    const solvedGroups = solve(0, 0, appearances, opponents, groups);

    if (solvedGroups) {
        return solvedGroups.map(grp => grp.map(idx => orderedPlayerIds[idx]));
    }

    const pairs = [];
    for (let i = 0; i < N; i++) {
        pairs.push([playerIds[i], playerIds[(i + 1) % N]]);
    }
    return pairs;
}

export function generateBattleSchedule(game, prompts, isFinalRound = false, finaleMode = null) {
    const playersInRound = game.players.filter(p => p.id in game.playerAnswers);
    if (playersInRound.length < 2) {
        game.battleSchedule = [];
        return;
    }

    if (!game.pairHistory) {
        game.pairHistory = {};
    }

    const activeFinaleMode = isFinalRound
        ? normalizeFinaleMode(finaleMode || game.finalRoundMode || 'movie')
        : null;
    const finaleMeta = isFinalRound ? getFinaleModeMeta(activeFinaleMode) : null;

    const playerIds = playersInRound.map(p => p.id);
    const battleGroups = generateBattlePairings(playerIds, game.currentRound || 1, game.pairHistory);

    battleGroups.forEach(group => {
        for (let i = 0; i < group.length; i++) {
            for (let j = i + 1; j < group.length; j++) {
                const key = getPairKey(group[i], group[j]);
                game.pairHistory[key] = (game.pairHistory[key] || 0) + 1;
            }
        }
    });

    helpers.shuffleArray(battleGroups);

    if (!game.usedBattlePrompts) game.usedBattlePrompts = [];
    if (!game.usedFinalPrompts) game.usedFinalPrompts = [];
    const usedBattleSet = new Set(game.usedBattlePrompts);
    const usedFinalSet = new Set(game.usedFinalPrompts);

    const rawPrompts = helpers.shuffleArray([...(prompts || [])]);
    const unseenPrompts = rawPrompts.filter(p => {
        if (!p) return false;
        if (isFinalRound) {
            return !isFinalPromptUsed(usedFinalSet, activeFinaleMode, p.genre, p.premise);
        }
        return !usedBattleSet.has(String(p));
    });
    const seenPrompts = rawPrompts.filter(p => p && !unseenPrompts.includes(p));
    const shuffledPrompts = [...seenPrompts, ...unseenPrompts];

    const instancePrefix = (game.gameInstanceId && game.gameInstanceId > 1) ? `g${game.gameInstanceId}-` : '';
    const isUaLang = game.language === 'ua' || game.language === 'uk';

    game.battleSchedule = battleGroups.map((group, index) => {
        const emergencyPrompt = isFinalRound
            ? (isUaLang
                ? { genre: 'Комедійний екшн', premise: 'Таємний агент рятує світ разом зі своїм балакучим котом.' }
                : { genre: 'Action', premise: 'A secret agent teams up with their talking cat.' })
            : (isUaLang
                ? `Творча битва #${index + 1}:`
                : `Creative battle! #${index + 1}`);
        const promptData = shuffledPrompts.pop() || emergencyPrompt;
        if (isFinalRound && promptData) {
            const key = formatUsedFinalPromptKey(activeFinaleMode, promptData.genre, promptData.premise);
            if (!isFinalPromptUsed(usedFinalSet, activeFinaleMode, promptData.genre, promptData.premise)) {
                usedFinalSet.add(key);
                game.usedFinalPrompts.push(key);
            }
        } else if (promptData) {
            const key = String(promptData);
            if (!usedBattleSet.has(key)) {
                usedBattleSet.add(key);
                game.usedBattlePrompts.push(key);
            }
        }

        const formatConfig = isFinalRound
            ? {
                formatType: 'multi_line',
                finaleMode: activeFinaleMode,
                genre: promptData.genre,
                premise: promptData.premise,
                lines: [
                    { id: 'title', label: finaleMeta.line1Label, placeholder: finaleMeta.line1Placeholder },
                    { id: 'tagline', label: finaleMeta.line2Label, placeholder: finaleMeta.line2Placeholder }
                ]
            }
            : {
                formatType: 'single_line',
                prompt: promptData,
                lines: [
                    {
                        id: 'main',
                        label: isUaLang ? 'Ваша відповідь' : 'Your Answer',
                        placeholder: isUaLang ? 'Натискайте на слова, щоб скласти відповідь' : 'Click words to build your answer'
                    }
                ]
            };

        return {
            id: `b-${instancePrefix}${game.currentRound}-${index}`,
            competitors: group,
            optionOrder: helpers.shuffleArray([...group]),
            formatConfig,
            ...(isFinalRound ? { finaleMode: activeFinaleMode } : {}),
            prompt: isFinalRound ? `${promptData.genre}: ${promptData.premise}` : promptData,
            genre: isFinalRound ? promptData.genre : null,
            premise: isFinalRound ? promptData.premise : null,
            promptTokens: [],
            wordBanks: {},
            answers: {},
            answerTileIds: {},
            votes: {},
        };
    });
    console.log(`[Game ${game.id}] Generated ${game.battleSchedule.length} battles for ${playerIds.length} players.`);
}

export function buildBattleTileLookup(battle, playerId) {
    const tileMap = new Map();
    (battle?.promptTokens || []).forEach((tok, idx) => {
        const isObj = typeof tok === 'object' && tok !== null;
        const id = isObj && tok.id ? tok.id : `p_${idx}`;
        const text = isObj ? tok.text : String(tok);
        tileMap.set(id, {
            id,
            text,
            authorId: null,
            source: 'prompt',
            bundleId: null
        });
    });
    (battle?.wordBanks?.[playerId] || []).forEach((tok, idx) => {
        const isObj = typeof tok === 'object' && tok !== null;
        const id = isObj && tok.id ? tok.id : `b_${idx}`;
        const text = isObj ? tok.text : String(tok);
        tileMap.set(id, {
            id,
            text,
            authorId: isObj ? (tok.authorId || null) : null,
            source: isObj ? (tok.source || 'bank') : 'bank',
            bundleId: isObj ? (tok.bundleId || null) : null
        });
    });
    return tileMap;
}

export function recordPlayerUsedBundles(game, playerId, bundleIds) {
    if (!game || !playerId || !Array.isArray(bundleIds) || bundleIds.length === 0) return;
    if (!game.playerUsedBundles) game.playerUsedBundles = {};
    const existing = new Set(game.playerUsedBundles[playerId] || []);
    bundleIds.forEach(bid => {
        if (bid) existing.add(bid);
    });
    game.playerUsedBundles[playerId] = [...existing];
}

export function resolveBattleSubmission(game, battle, playerId, submissionPayload, { allowPartialMultiLine = false } = {}) {
    if (!battle || !playerId || submissionPayload === undefined || submissionPayload === null) return null;

    const tileMap = buildBattleTileLookup(battle, playerId);
    const hasWordBank = (battle.wordBanks?.[playerId]?.length || 0) > 0;
    const lang = game?.language || 'en';
    const hasVocabTile = (tiles) => Array.isArray(tiles) && tiles.some(
        t => t && t.source !== 'punctuation' && /[\p{L}\p{N}]/u.test(String(t.text || ''))
    );
    const hasVocabText = (str) => typeof str === 'string' && /[\p{L}\p{N}]/u.test(str);
    const extractUsedBundles = (tiles) => tiles
        .filter(t => t.bundleId && !isStopwordOrConnector(t.text, lang))
        .map(t => t.bundleId);

    let rawTileIds = null;
    if (submissionPayload && typeof submissionPayload === 'object' && submissionPayload.tileIds !== undefined) {
        rawTileIds = submissionPayload.tileIds;
    } else if (Array.isArray(submissionPayload)) {
        rawTileIds = submissionPayload;
    } else if (submissionPayload && typeof submissionPayload === 'object' && Array.isArray(submissionPayload.answer)) {
        rawTileIds = submissionPayload.answer;
    } else if (
        submissionPayload &&
        typeof submissionPayload === 'object' &&
        submissionPayload.answer &&
        typeof submissionPayload.answer === 'object' &&
        (Array.isArray(submissionPayload.answer.title) || Array.isArray(submissionPayload.answer.tagline))
    ) {
        rawTileIds = submissionPayload.answer;
    }

    if (rawTileIds !== null) {
        if (Array.isArray(rawTileIds)) {
            if (rawTileIds.length === 0) return null;
            for (const tid of rawTileIds) {
                if (!tileMap.has(tid)) return null;
            }
            const tiles = rawTileIds.map(tid => tileMap.get(tid));
            if (!hasVocabTile(tiles)) return null;
            const answer = helpers.formatAnswerText(tiles.map(t => t.text).join(' '));
            const usedBundles = extractUsedBundles(tiles);
            return { answer, tileIds: [...rawTileIds], usedBundles };
        }
        if (typeof rawTileIds === 'object') {
            const titleIds = Array.isArray(rawTileIds.title) ? rawTileIds.title : [];
            const taglineIds = Array.isArray(rawTileIds.tagline) ? rawTileIds.tagline : [];
            if (titleIds.length === 0 && taglineIds.length === 0) return null;
            for (const tid of [...titleIds, ...taglineIds]) {
                if (!tileMap.has(tid)) return null;
            }
            const titleTiles = titleIds.map(tid => tileMap.get(tid));
            const taglineTiles = taglineIds.map(tid => tileMap.get(tid));
            const titleHasVocab = hasVocabTile(titleTiles);
            const taglineHasVocab = hasVocabTile(taglineTiles);
            if (allowPartialMultiLine) {
                if (!titleHasVocab && !taglineHasVocab) return null;
            } else if (!titleHasVocab || !taglineHasVocab) {
                return null;
            }
            const answer = {
                title: helpers.formatAnswerText(titleTiles.map(t => t.text).join(' ')),
                tagline: helpers.formatAnswerText(taglineTiles.map(t => t.text).join(' '))
            };
            const usedBundles = extractUsedBundles([...titleTiles, ...taglineTiles]);
            return {
                answer,
                tileIds: { title: [...titleIds], tagline: [...taglineIds] },
                usedBundles
            };
        }
        return null;
    }

    const rawAns = (submissionPayload && typeof submissionPayload === 'object' && submissionPayload.answer !== undefined)
        ? submissionPayload.answer
        : submissionPayload;

    if (hasWordBank) {
        const matchWordToTile = (word) => {
            const lower = word.toLowerCase();
            for (const tile of tileMap.values()) {
                if (String(tile.text).toLowerCase() === lower) {
                    return tile;
                }
            }
            return null;
        };

        if (typeof rawAns === 'string') {
            const tokens = helpers.tokenizeText(rawAns);
            if (tokens.length === 0) return null;
            const matchedTiles = [];
            for (const tok of tokens) {
                const matched = matchWordToTile(tok);
                if (!matched) return null;
                matchedTiles.push(matched);
            }
            if (!hasVocabTile(matchedTiles)) return null;
            return {
                answer: helpers.formatAnswerText(matchedTiles.map(t => t.text).join(' ')),
                tileIds: matchedTiles.map(t => t.id),
                usedBundles: extractUsedBundles(matchedTiles)
            };
        } else if (rawAns && typeof rawAns === 'object' && (typeof rawAns.title === 'string' || typeof rawAns.tagline === 'string')) {
            const titleTokens = helpers.tokenizeText(rawAns.title || '');
            const taglineTokens = helpers.tokenizeText(rawAns.tagline || '');
            if (titleTokens.length === 0 && taglineTokens.length === 0) return null;
            const matchedTitle = [];
            for (const tok of titleTokens) {
                const m = matchWordToTile(tok);
                if (!m) return null;
                matchedTitle.push(m);
            }
            const matchedTagline = [];
            for (const tok of taglineTokens) {
                const m = matchWordToTile(tok);
                if (!m) return null;
                matchedTagline.push(m);
            }
            const titleHasVocab = hasVocabTile(matchedTitle);
            const taglineHasVocab = hasVocabTile(matchedTagline);
            if (allowPartialMultiLine) {
                if (!titleHasVocab && !taglineHasVocab) return null;
            } else if (!titleHasVocab || !taglineHasVocab) {
                return null;
            }
            return {
                answer: {
                    title: helpers.formatAnswerText(matchedTitle.map(t => t.text).join(' ')),
                    tagline: helpers.formatAnswerText(matchedTagline.map(t => t.text).join(' '))
                },
                tileIds: {
                    title: matchedTitle.map(t => t.id),
                    tagline: matchedTagline.map(t => t.id)
                },
                usedBundles: extractUsedBundles([...matchedTitle, ...matchedTagline])
            };
        }
        return null;
    }

    if (typeof rawAns === 'string' && hasVocabText(rawAns)) {
        return { answer: rawAns, tileIds: null, usedBundles: [] };
    }
    if (rawAns && typeof rawAns === 'object') {
        const titleValid = hasVocabText(rawAns.title);
        const taglineValid = hasVocabText(rawAns.tagline);
        if (allowPartialMultiLine ? (titleValid || taglineValid) : (titleValid && taglineValid)) {
            return { answer: { title: rawAns.title || '', tagline: rawAns.tagline || '' }, tileIds: null, usedBundles: [] };
        }
    }
    return null;
}
