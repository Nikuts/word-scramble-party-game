<!-- src/lib/views/HostGameView.svelte -->
<script>
    import { onDestroy } from 'svelte';
    import { t, gameState, gamePhase, gamePlayers, phaseTimer, activeTimeBoostNotice, activeAllVotesInNotice, currentRound } from '../../stores.js';
    import { tweened } from 'svelte/motion';
    import { cubicOut } from 'svelte/easing';
    import LoadingSpinner from '../shared/LoadingSpinner.svelte';
    import ArcadeIcon from '../shared/ArcadeIcon.svelte';
    import HexBadge from '../shared/HexBadge.svelte';
    import SevenSegmentDisplay from '../shared/SevenSegmentDisplay.svelte';
    import HostTopHud from './host_game/HostTopHud.svelte';
    import FlyingReactionsOverlay from '../shared/FlyingReactionsOverlay.svelte';
    import ArcadeConfirmModal from '../shared/ArcadeConfirmModal.svelte';
    import { sendMessage } from '../../stores.js';
    import { triggerConfetti } from '../utils.js';
    import HostGetReady from './host_game/HostGetReady.svelte';
    import HostArena from './host_game/HostArena.svelte';
    import HostVoting from './host_game/HostVoting.svelte';
    import HostReveal from './host_game/HostReveal.svelte';
    import HostSpotlight from './host_game/HostSpotlight.svelte';
    import HostPodium from './host_game/HostPodium.svelte';

    let loadingMessage = '';
    let lastRevealedBattleId = null;
    let showEndGameModal = false;
    let confettiTimeoutIds = [];

    function scheduleConfetti(options, delayMs) {
        const tid = setTimeout(() => {
            confettiTimeoutIds = confettiTimeoutIds.filter(id => id !== tid);
            triggerConfetti({ zIndex: 5, ...options });
        }, delayMs);
        confettiTimeoutIds.push(tid);
    }

    const animatedScores = tweened({}, {
        duration: 500,
        easing: cubicOut,
        interpolate: (a, b) => {
            const result = {};
            const allKeys = new Set([...Object.keys(a), ...Object.keys(b)]);
            return t => {
                for (const key of allKeys) {
                    const from = a[key] || 0;
                    const to = b[key] || 0;
                    result[key] = (1 - t) * from + t * to;
                }
                return result;
            };
        }
    });

    let lastScoresSignature = '';
    $: if ($gamePlayers) {
        const sig = $gamePlayers.map(p => `${p.id}:${p.score}`).join('|');
        if (sig !== lastScoresSignature) {
            lastScoresSignature = sig;
            const scoresObject = $gamePlayers.reduce((acc, p) => {
                acc[p.id] = p.score;
                return acc;
            }, {});
            animatedScores.set(scoresObject);
        }
    }

    $: if ($gamePhase === 'battle_result_reveal') {
        const currentBattle = $gameState.battleSchedule?.[$gameState.currentVotingBattleIndex];
        if (currentBattle && currentBattle.id !== lastRevealedBattleId && currentBattle.winnerId) {
            lastRevealedBattleId = currentBattle.id;
            scheduleConfetti({ particleCount: 75, spread: 80, ticks: 120, origin: { y: 0.72 } }, 1000);
        }
    } else {
        lastRevealedBattleId = null;
    }

    let finalResultsShown = false;
    let displayedScores = {};
    let scoreAnimationId;

    onDestroy(() => {
        if (scoreAnimationId) cancelAnimationFrame(scoreAnimationId);
        confettiTimeoutIds.forEach(id => clearTimeout(id));
        confettiTimeoutIds = [];
    });

    $: {
        if (($gamePhase === 'generating_round' || $gamePhase === 'preparing_battles') && !loadingMessage) {
            const messages = $t.generatingRoundMessages || [$t.pleaseWait];
            loadingMessage = messages[Math.floor(Math.random() * messages.length)];
        } else if ($gamePhase !== 'generating_round' && $gamePhase !== 'preparing_battles') {
            loadingMessage = '';
        }

        if ($gamePhase === 'results' && !finalResultsShown) {
            finalResultsShown = true;
            scheduleConfetti({ particleCount: 180, spread: 115, ticks: 160, origin: { y: 0.4 } }, 500);

            const players = $gamePlayers;
            players.forEach(p => displayedScores[p.id] = 0);

            const animationDuration = 2000;
            let startTime;

            function animateScores(timestamp) {
                if (!startTime) startTime = timestamp;
                const progress = Math.min((timestamp - startTime) / animationDuration, 1);

                players.forEach(p => {
                    const finalScore = p.score;
                    const animatedScore = Math.floor(progress * finalScore);
                    displayedScores[p.id] = displayedScores[p.id] < finalScore ? animatedScore : finalScore;
                });

                displayedScores = { ...displayedScores };

                if (progress < 1) {
                    scoreAnimationId = requestAnimationFrame(animateScores);
                } else {
                    players.forEach(p => { displayedScores[p.id] = p.score; });
                    displayedScores = { ...displayedScores };
                }
            }
            scoreAnimationId = requestAnimationFrame(animateScores);
        } else if ($gamePhase !== 'results' && finalResultsShown) {
            finalResultsShown = false;
            displayedScores = {};
            if (scoreAnimationId) cancelAnimationFrame(scoreAnimationId);
        }
    }

    function handleForceEndGame() {
        showEndGameModal = true;
    }

    function confirmForceEndGame() {
        showEndGameModal = false;
        if ($gameState?.id) {
            sendMessage('force-end-game', { gameId: $gameState.id });
        }
    }

    $: isResultsPhase = $gamePhase === 'results';
    $: isSpotlightPhase = $gamePhase === 'finale_spotlight';
    $: isRevealPhase = $gamePhase === 'battle_result_reveal';
    $: isFinalizingResultsPhase = $gamePhase === 'finalizing_results';
    $: isLoadingPhase = $gamePhase === 'generating_round' || $gamePhase === 'preparing_battles' || isFinalizingResultsPhase;
</script>

<div class="h-full max-h-full lg:h-screen-safe lg:max-h-screen-safe w-full flex flex-col justify-start lg:justify-between p-2 sm:p-3 2xl:p-5 max-w-[min(98vw,210vh)] mx-auto safe-top safe-bottom relative select-none font-sans host-game-container overflow-y-auto lg:overflow-hidden box-border gap-2 2xl:gap-3.5">

    {#if $activeTimeBoostNotice}
        <div class="fixed bottom-5 inset-x-0 flex justify-center z-50 pointer-events-none px-4">
            <div class="cut-sm animate-bounce bg-amber-400 text-black px-4 py-1.5 font-display border-2 border-white flex items-center gap-2 text-sm sm:text-base shadow-lg">
                <ArcadeIcon name="clock" className="w-4 h-4" />
                <span>{$t.timeBoostUsed.replace('{name}', $activeTimeBoostNotice.playerName)}</span>
            </div>
        </div>
    {/if}

    {#if $activeAllVotesInNotice && $gamePhase === 'battle_voting'}
        <div class="fixed bottom-5 inset-x-0 flex justify-center z-50 pointer-events-none px-4">
            <div class="cut-sm animate-bounce bg-emerald-400 text-black px-5 py-2 font-display tracking-wider border-2 border-white flex items-center gap-2 text-sm sm:text-base shadow-lg">
                <ArcadeIcon name="vote" className="w-4 h-4" />
                <span>{($t.allVotesIn || 'ALL VOTES IN!').replace(/^🗳️\s*/, '')}</span>
            </div>
        </div>
    {/if}

    <!-- Prototype v5 Unified Top HUD Bar -->
    <HostTopHud
        actionLabel={$t.endTag || 'END'}
        actionTitle={$t.endGame}
        actionAriaLabel={$t.endGame || 'End Game'}
        onAction={handleForceEndGame}
    >
        <svelte:fragment slot="left">
            <span
                class="font-display text-xs sm:text-base lg:text-lg 2xl:text-xl text-slate-100 tracking-wide truncate block w-full"
                title={$gameState.theme || ''}
            >
                {$gameState.theme || '...'}
            </span>
        </svelte:fragment>

        <svelte:fragment slot="center">
            {#if isResultsPhase}
                <HexBadge borderClass="text-amber-400/90" className="px-5 sm:px-7 2xl:px-8 py-1.5 sm:py-2 text-amber-300 font-display text-base sm:text-xl 2xl:text-2xl leading-none">
                    <ArcadeIcon name="trophy" className="w-4 h-4 sm:w-5 sm:h-5 2xl:w-6 2xl:h-6" />
                    <span>{$t.finalTag || 'FINAL'}</span>
                </HexBadge>
            {:else if isLoadingPhase}
                <HexBadge borderClass="text-cyan-400/90" className="px-5 sm:px-7 2xl:px-8 py-1.5 sm:py-2 text-cyan-300 font-display text-base sm:text-xl 2xl:text-2xl leading-none">
                    <ArcadeIcon name={isFinalizingResultsPhase ? 'clock' : 'sparkles'} className="w-4 h-4 sm:w-5 sm:h-5 2xl:w-6 2xl:h-6" />
                    <span>{isFinalizingResultsPhase ? '...' : ($t.aiLabel || 'AI')}</span>
                </HexBadge>
            {:else}
                <SevenSegmentDisplay
                    time={$phaseTimer}
                    size="sm"
                    showLabel={false}
                    hex={true}
                    disableLowWarning={isRevealPhase || isSpotlightPhase}
                />
            {/if}
        </svelte:fragment>

        <svelte:fragment slot="right-status">
            {#if isResultsPhase}
                <span class="hidden lg:inline font-display text-xs sm:text-sm lg:text-base 2xl:text-lg text-secondary tracking-widest uppercase truncate">
                    {$t.matchComplete || 'MATCH COMPLETE'}
                </span>
            {:else if isSpotlightPhase}
                <span class="hidden lg:inline font-display text-xs sm:text-sm lg:text-base 2xl:text-lg text-secondary tracking-widest uppercase truncate">
                    {$t.finaleSpotlightTitle || 'FINALE SPOTLIGHT'}
                </span>
            {:else}
                <span class="hidden sm:inline font-display text-xs sm:text-sm lg:text-base 2xl:text-lg text-emerald-400 tracking-widest uppercase truncate">
                    {$t.round ? `${$t.round} ${$currentRound || 1} / 3` : `ROUND ${$currentRound || 1} / 3`}
                </span>
            {/if}
        </svelte:fragment>
    </HostTopHud>

    {#if $gameState?.isPaused}
        <div role="status" aria-live="polite" class="relative z-20 flex-shrink-0 w-full cut-sm bg-amber-950/90 border-2 border-amber-400 text-amber-200 px-4 py-1.5 font-display text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2">
            <ArcadeIcon name="clock" className="w-4 h-4 flex-shrink-0" />
            <span>{$t.gamePaused || 'PAUSED · WAITING FOR PLAYERS TO RECONNECT'}</span>
        </div>
    {/if}

    {#if isFinalizingResultsPhase}
        <main class="flex-1 flex flex-col items-center justify-center my-auto min-h-0 w-full">
            <LoadingSpinner message={$t.finalizingResults || $t.pleaseWait} activeStep={0} />
        </main>

    {:else if isLoadingPhase}
        <main class="flex-1 flex flex-col items-center justify-center my-auto min-h-0 w-full">
            <LoadingSpinner
                message={loadingMessage}
                stageBadge={$gamePhase === 'generating_round'
                    ? ($t.preparingRound ? $t.preparingRound.replace('{currentRound}', $currentRound || 1) : `PREPARING ROUND ${$currentRound || 1}`)
                    : ($t.aiBuildBattles || 'MATCHING BATTLES')}
                activeStep={$gamePhase === 'generating_round' ? 1 : 2}
            />
        </main>

    {:else if $gamePhase === 'get_ready' || $gamePhase === 'battle_get_ready' || $gamePhase === 'voting_get_ready'}
        <HostGetReady animatedScores={$animatedScores} />

    {:else if $gamePhase === 'question' || $gamePhase === 'battle_answering'}
        <HostArena animatedScores={$animatedScores} />

    {:else if $gamePhase === 'battle_voting'}
        <HostVoting />

    {:else if isRevealPhase}
        <HostReveal animatedScores={$animatedScores} />

    {:else if isSpotlightPhase}
        <HostSpotlight />

    {:else if isResultsPhase}
        <HostPodium {displayedScores} />
    {/if}

    <FlyingReactionsOverlay />

    <ArcadeConfirmModal
        bind:open={showEndGameModal}
        title={$t.endGame || 'End Game'}
        message={$t.confirmEndGame}
        confirmLabel={$t.endGame || 'End Game'}
        cancelLabel={$t.cancel || 'Cancel'}
        variant="danger"
        on:confirm={confirmForceEndGame}
    />
</div>
