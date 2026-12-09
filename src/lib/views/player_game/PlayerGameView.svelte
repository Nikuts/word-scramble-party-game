<script>
    import { t, showBattleHistory, gamePhase, phaseTimer, currentRound, myPlayerQuestions, myBattlesToAnswer, currentVotingBattle, currentPlayerDetails, gameState, activeTimeBoostNotice, activeAllVotesInNotice, musicMuted, toggleMusicMuted } from '../../../stores.js';
    import { tweened } from 'svelte/motion';
    import { cubicOut } from 'svelte/easing';
    import LoadingSpinner from '../../shared/LoadingSpinner.svelte';

    import PlayerGetReadyView from './PlayerGetReadyView.svelte';
    import PlayerQuestionView from './PlayerQuestionView.svelte';
    import PlayerBattleGetReadyView from './PlayerBattleGetReadyView.svelte';
    import PlayerBattleAnsweringView from './PlayerBattleAnsweringView.svelte';
    import PlayerVotingGetReadyView from './PlayerVotingGetReadyView.svelte';
    import PlayerBattleVotingView from './PlayerBattleVotingView.svelte';
    import PlayerBattleRevealView from './PlayerBattleRevealView.svelte';
    import PlayerSpotlightView from './PlayerSpotlightView.svelte';
    import PlayerResultsView from './PlayerResultsView.svelte';
    import PixelAvatar from '../../shared/PixelAvatar.svelte';
    import ArcadeIcon from '../../shared/ArcadeIcon.svelte';

    let loadingMessage = '';
    let LazyBattleHistoryView = null;

    $: if ($showBattleHistory && $gamePhase === 'results' && !LazyBattleHistoryView) {
        import('./PlayerBattleHistoryView.svelte').then((mod) => {
            LazyBattleHistoryView = mod.default;
        });
    }

    const animatedScore = tweened($currentPlayerDetails?.score || 0, {
        duration: 400,
        easing: cubicOut
    });
    $: animatedScore.set($currentPlayerDetails?.score || 0);

    $: if ($gamePhase === 'generating_round' || $gamePhase === 'preparing_battles') {
        if (!loadingMessage) {
            const messages = $t.generatingRoundMessages || [$t.pleaseWait];
            loadingMessage = messages[Math.floor(Math.random() * messages.length)];
        }
    } else {
        loadingMessage = '';
    }
</script>

<div class="h-screen-safe max-h-screen-safe w-full flex flex-col justify-between overflow-hidden select-none font-sans box-border relative">
    {#if $activeTimeBoostNotice}
        <div class="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] inset-x-0 flex justify-center z-50 pointer-events-none px-4">
            <div class="cut-sm animate-bounce bg-amber-400 text-black px-3.5 py-1.5 font-display border-2 border-white flex items-center gap-1.5 text-xs sm:text-sm shadow-lg">
                <ArcadeIcon name="clock" className="w-4 h-4" />
                <span>{$t.timeBoostUsed.replace('{name}', $activeTimeBoostNotice.playerName)}</span>
            </div>
        </div>
    {/if}

    {#if $activeAllVotesInNotice && $gamePhase === 'battle_voting'}
        <div class="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] inset-x-0 flex justify-center z-50 pointer-events-none px-4">
            <div class="cut-sm animate-bounce bg-emerald-400 text-black px-4 py-1.5 font-display tracking-wider border-2 border-white flex items-center gap-1.5 text-xs sm:text-sm shadow-lg">
                <ArcadeIcon name="vote" className="w-4 h-4" />
                <span>{($t.allVotesIn || 'ALL VOTES IN!').replace(/^🗳️\s*/, '')}</span>
            </div>
        </div>
    {/if}

    {#if $currentPlayerDetails}
        <header class="flex-shrink-0 bg-[#131126] px-3.5 py-1.5 z-10 border-b-2 pt-[max(6px,env(safe-area-inset-top))]" style="border-color: var(--color-secondary);">
            <div class="w-full max-w-md md:max-w-4xl mx-auto flex items-center justify-between gap-3">
                <div class="flex items-center gap-2.5 min-w-0">
                    <div class="w-9 h-9 sm:w-10 sm:h-10 flex-shrink-0">
                        <PixelAvatar avatar={$currentPlayerDetails.avatar} decorative={true} />
                    </div>
                    <div class="min-w-0">
                        <div class="flex items-center gap-1.5">
                            <span class="font-display text-sm sm:text-base truncate block text-white">{$currentPlayerDetails.name}</span>
                            {#if $currentPlayerDetails.isHost}
                                <span class="cut-sm px-1.5 py-0.5 bg-amber-400 text-black text-[9px] font-display uppercase">{$t.host || 'HOST'}</span>
                            {/if}
                        </div>
                    </div>
                </div>
                <div class="flex items-center gap-2 flex-shrink-0">
                    {#if $currentPlayerDetails.isHost}
                        <button
                            type="button"
                            on:click={toggleMusicMuted}
                            data-testid="player-music-toggle-btn"
                            aria-label={$t.toggleMusic || 'Toggle music'}
                            aria-pressed={!$musicMuted}
                            title={$musicMuted ? ($t.musicOff || 'Music Off') : ($t.musicOn || 'Music On')}
                            class="cut-sm min-w-[40px] min-h-[40px] p-2 border transition-colors flex items-center justify-center cursor-pointer {$musicMuted
                                ? 'bg-[#0a0914] border-[#332e59] text-slate-400 hover:text-white'
                                : 'bg-emerald-950/60 border-emerald-400/75 text-emerald-300 hover:text-emerald-200'}"
                        >
                            <ArcadeIcon name={$musicMuted ? 'music-off' : 'music'} className="w-4 h-4" />
                        </button>
                    {/if}
                    <div class="text-right flex-shrink-0">
                        <span class="font-bold text-lg sm:text-xl text-primary font-mono">{Math.round($animatedScore).toLocaleString()}</span>
                        <span class="text-xs text-slate-400 font-display"> {$t.pts || $t.score || 'PTS'}</span>
                    </div>
                </div>
            </div>
        </header>
    {/if}

    {#if $gameState?.isPaused}
        <div role="status" aria-live="polite" class="flex-shrink-0 bg-amber-950/90 border-b border-amber-400 text-amber-200 px-3 py-1.5 text-center font-display text-xs uppercase tracking-wider flex items-center justify-center gap-2">
            <ArcadeIcon name="clock" className="w-3.5 h-3.5 flex-shrink-0" />
            <span>{$t.gamePaused || 'PAUSED · WAITING FOR PLAYERS TO RECONNECT'}</span>
        </div>
    {/if}

    <main class="flex-1 min-h-0 w-full flex flex-col overflow-hidden relative">
        {#if $showBattleHistory && $gamePhase === 'results'}
            {#if LazyBattleHistoryView}
                <svelte:component this={LazyBattleHistoryView} game={$gameState} player={$currentPlayerDetails} />
            {:else}
                <LoadingSpinner message={$t.pleaseWait} />
            {/if}
        {:else if $gamePhase === 'generating_round' || $gamePhase === 'preparing_battles'}
            <LoadingSpinner message={loadingMessage} />
        {:else if $gamePhase === 'finalizing_results'}
            <LoadingSpinner message={$t.finalizingResults || $t.pleaseWait} />
        {:else if $gamePhase === 'get_ready'}
            <PlayerGetReadyView timer={$phaseTimer} round={$currentRound} />
        {:else if $gamePhase === 'question'}
            <PlayerQuestionView timer={$phaseTimer} questions={$myPlayerQuestions}/>
        {:else if $gamePhase === 'battle_get_ready'}
            <PlayerBattleGetReadyView timer={$phaseTimer} />
        {:else if $gamePhase === 'battle_answering'}
            <PlayerBattleAnsweringView
                timer={$phaseTimer}
                battlesToAnswer={$myBattlesToAnswer}
                gameId={$gameState?.id}
                playerId={$currentPlayerDetails?.id}
            />
        {:else if $gamePhase === 'voting_get_ready'}
            <PlayerVotingGetReadyView timer={$phaseTimer} />
        {:else if $gamePhase === 'battle_voting'}
            <PlayerBattleVotingView timer={$phaseTimer} battle={$currentVotingBattle} player={$currentPlayerDetails} gameId={$gameState?.id} players={$gameState?.players}/>
        {:else if $gamePhase === 'battle_result_reveal'}
            <PlayerBattleRevealView timer={$phaseTimer} battle={$currentVotingBattle} player={$currentPlayerDetails} gameId={$gameState?.id} players={$gameState?.players} />
        {:else if $gamePhase === 'finale_spotlight'}
            <PlayerSpotlightView game={$gameState} player={$currentPlayerDetails} timer={$phaseTimer} />
        {:else if $gamePhase === 'results'}
            <PlayerResultsView game={$gameState} player={$currentPlayerDetails} />
        {/if}
    </main>
</div>
