<!-- src/lib/views/player_game/PlayerSpotlightView.svelte -->
<script>
    import { t, sendMessage } from '../../../stores.js';
    import FinalePosterCard from '../../shared/FinalePosterCard.svelte';
    import SvgReactionButtons from '../../shared/SvgReactionButtons.svelte';

    export let game;
    export let player;
    export let timer = 14;

    $: poster = game?.finalePoster || null;
    $: roasts = Array.isArray(game?.spotlightRoasts) ? game.spotlightRoasts : [];
    $: leadRoast = roasts[0] || null;
    $: isHost = Boolean(player?.isHost);

    function handleSkipSpotlight() {
        if (game?.id && isHost) {
            sendMessage('skip-finale-spotlight', { gameId: game.id });
        }
    }
</script>

<div class="w-full h-full flex flex-col justify-between p-3 pb-[max(8px,env(safe-area-inset-bottom))] max-w-md md:max-w-3xl mx-auto select-none font-sans overflow-hidden box-border">
    <div class="flex-1 min-h-0 overflow-y-auto flex flex-col pr-0.5 mb-2">
        <div class="my-auto flex flex-col gap-3 bg-[#131126] border-2 border-fuchsia-400/75 cut-md p-3.5 sm:p-4">
            <div class="text-center space-y-1">
                <span class="fighter-crest px-3 py-1 bg-fuchsia-500 text-black font-display text-xs uppercase tracking-wider">
                    🎬 {$t.finaleSpotlightTitle || 'FINALE SPOTLIGHT'} · {Math.max(0, Number(timer ?? 0))}{$t.secondsShort || 's'}
                </span>
                <p class="text-xs text-slate-300 m-0">
                    {$t.spotlightPhoneSubtitle || 'React live as the Finale Poster hits the TV!'}
                </p>
            </div>

            {#if poster}
                <FinalePosterCard {poster} size="mobile" />
            {/if}

            {#if leadRoast}
                <div class="cut-sm p-2.5 bg-[#0a0914] border border-fuchsia-500/60 text-left">
                    <div class="text-[10px] font-display text-fuchsia-300 uppercase mb-0.5">
                        🎤 {leadRoast.badge || ($t.aiMcSpotlightHeader || 'AI MC')}
                    </div>
                    <p class="text-xs text-slate-100 leading-snug m-0">{leadRoast.text}</p>
                </div>
            {/if}
        </div>
    </div>

    <div class="space-y-2 pt-2 border-t border-[#332e59] flex-shrink-0 mb-1.5">
        {#if isHost}
            <button
                type="button"
                on:click={handleSkipSpotlight}
                data-testid="skip-finale-spotlight-btn"
                class="btn-arcade w-full py-2.5 px-4 text-xs sm:text-sm"
                style="--btn-color: var(--color-warning);"
            >
                <span>⏭ {$t.skipToPodium || 'SKIP TO PODIUM & RESULTS'}</span>
            </button>
        {:else}
            <div class="p-2 cut-sm bg-[#0a0914] border border-[#332e59] text-center text-xs text-slate-300">
                {$t.watchSpotlightOnTv || 'Watch the Finale Spotlight on TV...'}
            </div>
        {/if}
    </div>

    <footer class="pt-1.5 border-t border-[#332e59] flex-shrink-0">
        <SvgReactionButtons compact={true} />
    </footer>
</div>
