// game/handlers/connectionHandlers.js
import * as manager from '../manager.js';
import * as gameService from '../services/gameService.js';
import * as timerService from '../services/timerService.js';
import * as battleService from '../services/battleService.js';
import * as helpers from '../helpers.js';
import { generateInitialThemes, armLobbyInactivityTimeout } from './lobbyHandlers.js';
import {
    PLAYER_RECONNECTION_TIMEOUT,
    HOST_REASSIGNMENT_TIMEOUT_SECONDS,
    PLAYER_AWAY_GRACE_MS
} from '../../shared/config.js';

function evictStaleSocket(io, socketId, gameId) {
    if (!socketId || !io?.sockets?.sockets?.get) return;
    const oldSocket = io.sockets.sockets.get(socketId);
    if (!oldSocket) return;
    oldSocket.leave?.(gameId);
    if (oldSocket.data) {
        oldSocket.data.gameId = null;
        oldSocket.data.playerId = null;
        oldSocket.data.isHostDisplay = false;
    }
    oldSocket.emit?.('session-replaced', { gameId });
}

function cleanupRemovedPlayerStateAndAdvance(io, game, removedPlayer) {
    if (!game || !removedPlayer) return false;
    const removedId = removedPlayer.id;
    const removedQuestionIds = new Set(
        (game.playerAnswers?.[removedId]?.questions || []).map(q => q.id)
    );
    if (game.playerAnswers?.[removedId]) {
        delete game.playerAnswers[removedId];
    }
    if (game.reserveQuestions?.[removedId]) {
        delete game.reserveQuestions[removedId];
    }
    if (game.partialAnswers) {
        for (const key of Object.keys(game.partialAnswers)) {
            if (removedQuestionIds.has(key) || (key.startsWith('b-') && key.endsWith(`-${removedId}`))) {
                delete game.partialAnswers[key];
            }
        }
    }

    if (removedPlayer.isHost) {
        helpers.assignHostPlayer(game);
    }

    const connectedPlayers = game.players.filter(p => p.socketId !== null);
    if (connectedPlayers.length === 0) return false;

    if (game.phase === 'question') {
        const connectedParticipating = connectedPlayers.filter(p => game.playerAnswers?.[p.id]);
        if (connectedParticipating.length > 0 && connectedParticipating.every(p => game.playerAnswers[p.id]?.submittedAll)) {
            battleService.prepareBattlePhase(io, game);
            return true;
        }
    } else if (game.phase === 'battle_answering') {
        const connectedIds = new Set(connectedPlayers.map(p => p.id));
        const activeCompetitors = [...new Set((game.battleSchedule || []).flatMap(b => b.competitors || []))]
            .filter(cId => connectedIds.has(cId));
        const allAnswered = activeCompetitors.length > 0 && activeCompetitors.every(cId =>
            (game.battleSchedule || [])
                .filter(b => b.competitors?.includes(cId))
                .every(b => Boolean(b.answers?.[cId]))
        );
        if (allAnswered) {
            battleService.startVotingGetReadyPhase(io, game);
            return true;
        }
    } else if (game.phase === 'battle_voting') {
        const currentBattle = game.battleSchedule?.[game.currentVotingBattleIndex];
        if (currentBattle) {
            const remainingNonCompetitors = game.players.filter(p => !currentBattle.competitors.includes(p.id));
            const eligibleConnectedVoters = remainingNonCompetitors.filter(p => p.socketId !== null);
            const allVoted = (eligibleConnectedVoters.length > 0 && eligibleConnectedVoters.every(p => Boolean(currentBattle.votes?.[p.id])))
                || remainingNonCompetitors.length === 0;
            if (allVoted) {
                io.to(game.id).emit('all-votes-in', { battleId: currentBattle.id });
                battleService.processVoteAndStartReveal(io, game, false);
                return true;
            }
        }
    }
    return false;
}

export function handleDisconnect(io, socket) {
    const game = manager.getGameFromSocket(socket);

    if (!game) return;

    let stateHasChanged = false;
    const gameId = game.id;

    if (game.hostDisplaySocketId === socket.id) {
        console.log(`[Game ${gameId}] Host Display disconnected. Awaiting reconnect.`);
        game.hostDisplaySocketId = null;
        stateHasChanged = true;
    }

    const player = game.players.find(p => p.socketId === socket.id);
    if (player) {
        console.log(`[Game ${gameId}] Player ${player.name} disconnected.`);
        player.socketId = null;
        player.isAway = true;
        stateHasChanged = true;

        if (!game.playerAwayTimers) game.playerAwayTimers = {};
        clearTimeout(game.playerAwayTimers[player.id]);
        game.playerAwayTimers[player.id] = setTimeout(() => {
            const currentGame = manager.getGame(gameId);
            if (currentGame) {
                const target = currentGame.players.find(p => p.id === player.id);
                if (target && !target.socketId && target.isAway) {
                    target.isAway = false;
                    helpers.broadcastGameState(io, gameId);
                }
                if (currentGame.playerAwayTimers) {
                    delete currentGame.playerAwayTimers[player.id];
                }
            }
        }, PLAYER_AWAY_GRACE_MS);

        if (player.isHost) {
            console.log(`[Game ${gameId}] Host ${player.name} disconnected. Starting ${HOST_REASSIGNMENT_TIMEOUT_SECONDS}s reassignment timer.`);
            clearTimeout(game.hostReassignmentTimerId);
            game.hostReassignmentTimerId = setTimeout(() => {
                const currentGame = manager.getGame(gameId);
                if (currentGame) {
                    const disconnectedHost = currentGame.players.find(p => p.id === player.id);
                    if (disconnectedHost && !disconnectedHost.socketId) {
                        console.log(`[Game ${gameId}] Host reassignment timer fired. Assigning new host.`);
                        helpers.assignHostPlayer(currentGame);
                        helpers.broadcastGameState(io, gameId);
                    }
                    currentGame.hostReassignmentTimerId = null;
                }
            }, HOST_REASSIGNMENT_TIMEOUT_SECONDS * 1000);
        }

        const connectedPlayers = game.players.filter(p => p.socketId);
        if (connectedPlayers.length === 0 && game.phase !== 'lobby' && game.phase !== 'results') {
            timerService.pauseTimer(game);
        }

        clearTimeout(game.playerReconnectionTimers[player.id]);
        game.playerReconnectionTimers[player.id] = setTimeout(() => {
            const currentGame = manager.getGame(gameId);
            if (currentGame) {
                const pIndex = currentGame.players.findIndex(p => p.id === player.id);
                if (pIndex > -1 && !currentGame.players[pIndex].socketId) {
                    const targetPlayer = currentGame.players[pIndex];
                    if (currentGame.playerReconnectionTimers?.[targetPlayer.id]) {
                        clearTimeout(currentGame.playerReconnectionTimers[targetPlayer.id]);
                        delete currentGame.playerReconnectionTimers[targetPlayer.id];
                    }
                    if (currentGame.playerAwayTimers?.[targetPlayer.id]) {
                        clearTimeout(currentGame.playerAwayTimers[targetPlayer.id]);
                        delete currentGame.playerAwayTimers[targetPlayer.id];
                    }

                    if (currentGame.phase === 'results') {
                        targetPlayer.isAway = false;
                        const anyConnected = currentGame.players.some(p => Boolean(p.socketId));
                        if (!anyConnected && !currentGame.hostDisplaySocketId) {
                            console.log(`[Game ${gameId}] Results room is now empty and will be deleted.`);
                            manager.deleteGame(gameId);
                        } else {
                            helpers.assignHostPlayer(currentGame);
                            helpers.broadcastGameState(io, gameId);
                        }
                        return;
                    }

                    console.log(`[Game ${gameId}] Player ${player.name} timed out. Removing from game.`);
                    const [removedPlayer] = currentGame.players.splice(pIndex, 1);
                    
                    if (currentGame.players.length === 0 && !currentGame.hostDisplaySocketId) {
                        console.log(`[Game ${gameId}] Game is now empty and will be deleted.`);
                        manager.deleteGame(gameId);
                    } else {
                        const advanced = cleanupRemovedPlayerStateAndAdvance(io, currentGame, removedPlayer);
                        if (!advanced) {
                            helpers.broadcastGameState(io, gameId);
                        }
                    }
                }
            }
        }, PLAYER_RECONNECTION_TIMEOUT);
    }

    if (stateHasChanged) {
        helpers.broadcastGameState(io, gameId);
    }
}

export function handleReconnectPlayer(io, socket, { gameId, playerId, playerToken }) {
    const game = manager.getGame(gameId);
    const player = game?.players.find(p => p.id === playerId);

    if (game && player && player.token === playerToken) {
        if (!game.playerReconnectionTimers) game.playerReconnectionTimers = {};

        if (game.hostReassignmentTimerId && player.isHost) {
            console.log(`[Game ${game.id}] Host ${player.name} reconnected. Cancelling host reassignment.`);
            clearTimeout(game.hostReassignmentTimerId);
            game.hostReassignmentTimerId = null;
        }

        clearTimeout(game.playerReconnectionTimers[playerId]);
        delete game.playerReconnectionTimers[playerId];
        if (game.playerAwayTimers?.[playerId]) {
            clearTimeout(game.playerAwayTimers[playerId]);
            delete game.playerAwayTimers[playerId];
        }

        if (player.socketId && player.socketId !== socket.id) {
            evictStaleSocket(io, player.socketId, gameId);
        }
        player.socketId = socket.id;
        player.isAway = false;
        socket.join(gameId);
        helpers.bindSocketToGame(socket, gameId, { playerId: player.id });
        helpers.assignHostPlayer(game);

        if (game.isPaused) {
            timerService.resumeTimer(io, game);
        }
        
        const partialAnswersForPlayer = {};
        if (game.playerAnswers) {
            const playerQuestions = game.playerAnswers[playerId]?.questions || [];
            playerQuestions.forEach(q => {
                if (game.partialAnswers[q.id]) partialAnswersForPlayer[q.id] = game.partialAnswers[q.id];
            });
        }
        if (game.battleSchedule) {
            game.battleSchedule.forEach(battle => {
                if (battle.competitors.includes(playerId)) {
                     const key = `b-${battle.id}-${playerId}`;
                     if(game.partialAnswers[key]) partialAnswersForPlayer[key] = game.partialAnswers[key];
                }
            });
        }

        socket.emit('player-reconnected', { 
            gameState: helpers.getSanitizedGameState(game, { role: 'player', playerId: player.id }),
            partialAnswers: partialAnswersForPlayer 
        });
        helpers.broadcastGameState(io, gameId);
    } else {
        socket.emit('reconnect-failed');
    }
}

export function handleJoinAsHostDisplay(io, socket, { gameId, hostToken }) {
    const game = manager.getGame(gameId);
    if (game && (!game.hostToken || hostToken === game.hostToken)) {
        if (game.hostDisplaySocketId && game.hostDisplaySocketId !== socket.id) {
            evictStaleSocket(io, game.hostDisplaySocketId, gameId);
        }
        socket.join(gameId);
        helpers.bindSocketToGame(socket, gameId, { isHostDisplay: true });
        game.hostDisplaySocketId = socket.id;
        socket.emit('player-reconnected', { gameState: helpers.getSanitizedGameState(game, { role: 'hostDisplay' }) });
        helpers.broadcastGameState(io, gameId);
    } else {
        socket.emit('reconnect-failed');
    }
}

export function handleLeaveGame(io, socket, { gameId, playerId }) {
    const game = manager.getGame(gameId);
    if (!game) return;

    const player = helpers.getAuthenticatedPlayer(game, socket, playerId);
    if (!player) return;

    const playerIndex = game.players.findIndex(p => p.id === player.id);
    if (playerIndex > -1) {
        socket.leave?.(gameId);
        if (socket.data?.gameId === gameId && socket.data?.playerId === player.id) {
            socket.data.gameId = null;
            socket.data.playerId = null;
        }
        if (game.playerReconnectionTimers?.[player.id]) {
            clearTimeout(game.playerReconnectionTimers[player.id]);
            delete game.playerReconnectionTimers[player.id];
        }
        if (game.playerAwayTimers?.[player.id]) {
            clearTimeout(game.playerAwayTimers[player.id]);
            delete game.playerAwayTimers[player.id];
        }
        if (player.isHost && game.hostReassignmentTimerId) {
            clearTimeout(game.hostReassignmentTimerId);
            game.hostReassignmentTimerId = null;
        }

        if (game.phase === 'results') {
            player.socketId = null;
            player.isAway = false;
            const hasConnectedPlayers = game.players.some(p => Boolean(p.socketId));
            if (!hasConnectedPlayers) {
                if (game.hostDisplaySocketId) {
                    io.to(game.hostDisplaySocketId).emit('all-players-left');
                }
                manager.deleteGame(gameId);
                return;
            }
            helpers.assignHostPlayer(game);
            helpers.broadcastGameState(io, gameId);
            return;
        }

        const removedPlayer = game.players.splice(playerIndex, 1)[0];
        if (game.players.length === 0) {
            if (game.hostDisplaySocketId) {
                io.to(game.hostDisplaySocketId).emit('all-players-left');
            }
            manager.deleteGame(gameId);
            return;
        }
        const advanced = cleanupRemovedPlayerStateAndAdvance(io, game, removedPlayer);
        if (!advanced) {
            helpers.broadcastGameState(io, gameId);
        }
    }
}

export function handlePlayAgain(io, socket, { gameId }) {
    const game = manager.getGame(gameId);
    if (game && helpers.isHostOrHostDisplay(game, socket)) {
        gameService.resetGameForRestart(game);
        armLobbyInactivityTimeout(io, game);
        helpers.broadcastGameState(io, gameId);
        generateInitialThemes(io, game);
    }
}

export function handleForceEndGame(io, socket, { gameId }) {
    const game = manager.getGame(gameId);
    if (game && helpers.isHostOrHostDisplay(game, socket)) {
        timerService.clearPhaseTimer(game);
        console.log(`[Game ${gameId}] Game end requested. Timers cleared.`);

        io.to(gameId).emit('game-force-ended');
        
        setTimeout(() => {
            manager.deleteGame(gameId);
            io.in(gameId).disconnectSockets(true);
            console.log(`[Game ${gameId}] Game forcefully ended and deleted.`);
        }, 500);
    }
}
