<script>
    import { t, gameState, currentRound } from '../../../stores.js';
    import { QUESTIONS_PER_ROUND } from '../../../../shared/config.js';
    import { getFinaleModeMeta } from '../../../../shared/finalRoundModes.js';
    import SevenSegmentDisplay from '../../shared/SevenSegmentDisplay.svelte';
    import ArcadeIcon from '../../shared/ArcadeIcon.svelte';
    export let timer = 0;

    $: isFinalRound = ($currentRound || 1) >= QUESTIONS_PER_ROUND.length;
    $: finaleMeta = isFinalRound ? getFinaleModeMeta($gameState?.finalRoundMode || 'movie', $t) : null;
    $: neonColor = isFinalRound
        ? (finaleMeta?.isProduct ? 'var(--color-warning)' : (finaleMeta?.isNews ? '#fb7185' : 'var(--color-secondary)'))
        : 'var(--color-secondary)';
    $: subtitleColor = isFinalRound
        ? (finaleMeta?.isProduct ? 'text-amber-300' : (finaleMeta?.isNews ? 'text-rose-300' : 'text-fuchsia-300'))
        : 'text-fuchsia-300';
</script>

<div class="w-full h-full flex flex-col justify-center items-center p-4 max-w-md md:max-w-lg mx-auto select-none font-sans text-center">
    <div class="w-full panel-arcade p-6 cut-lg flex flex-col items-center justify-center" style="--neon-color: {neonColor};">
        <div class="w-12 h-12 cut-sm bg-[#0a0914] border-2 flex items-center justify-center mb-3 {isFinalRound ? (finaleMeta?.isProduct ? 'border-amber-400 text-amber-300' : (finaleMeta?.isNews ? 'border-rose-400 text-rose-300' : 'border-secondary text-secondary')) : 'border-secondary text-secondary'}">
            <ArcadeIcon name="sword" className="w-7 h-7" />
        </div>

        <h1 class="text-2xl sm:text-3xl font-display tracking-wider uppercase mb-1 text-white">
            {isFinalRound ? finaleMeta.getReadyTitle : ($t.battleGetReadyTitle || 'BATTLE INCOMING!')}
        </h1>

        <h2 class="text-xs sm:text-sm font-display {subtitleColor} tracking-widest uppercase mb-4">
            {#if isFinalRound && finaleMeta?.isNews}● {/if}{isFinalRound ? finaleMeta.getReadyFooter : ($t.battlePhase || 'BATTLE PHASE')}
        </h2>

        <div class="my-2">
            <SevenSegmentDisplay time={timer} showLabel={false} size="md" />
        </div>

        <p class="text-xs sm:text-sm font-sans text-slate-300 mt-3 leading-relaxed">
            {isFinalRound ? finaleMeta.getReadySubtitle : ($t.instructions2Text || 'Combine opponents\' words to craft the funniest winning punchlines!')}
        </p>
    </div>
</div>
