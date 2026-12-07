<!-- src/lib/views/host_game/HostSpotlight.svelte -->
<script>
    import { onDestroy } from 'svelte';
    import { t, gameState, phaseTimer } from '../../../stores.js';
    import { musicManager } from '../../audio/musicManager.js';
    import ArcadeIcon from '../../shared/ArcadeIcon.svelte';
    import FinalePosterCard from '../../shared/FinalePosterCard.svelte';

    let activeAudio = null;
    let isTtsPlaying = false;
    let audioProgressPct = 0;
    let playedClipId = null;

    $: poster = $gameState?.finalePoster || null;
    $: roasts = Array.isArray($gameState?.spotlightRoasts) ? $gameState.spotlightRoasts : [];
    $: ttsMeta = $gameState?.finaleTts || null;
    $: totalDuration = Math.max(1, Number($gameState?.finaleSpotlightDuration || 14));
    $: remainingSec = Math.max(0, Number($phaseTimer ?? totalDuration));
    $: countdownProgressPct = Math.min(100, Math.max(0, Math.round(((totalDuration - remainingSec) / totalDuration) * 100)));

    function stopTtsPlayback() {
        if (activeAudio) {
            try {
                activeAudio.pause();
                activeAudio.src = '';
            } catch {}
            activeAudio = null;
        }
        isTtsPlaying = false;
        audioProgressPct = 0;
    }

    function startTtsPlayback(meta) {
        if (!meta?.url || typeof Audio === 'undefined') return;
        stopTtsPlayback();
        try {
            const audio = new Audio(meta.url);
            activeAudio = audio;
            const duckMs = Math.max(4000, Math.ceil(Number(meta.durationSec || 9) * 1000) + 500);

            audio.addEventListener('timeupdate', () => {
                if (activeAudio === audio && Number.isFinite(audio.duration) && audio.duration > 0) {
                    audioProgressPct = Math.min(100, (audio.currentTime / audio.duration) * 100);
                }
            });
            audio.addEventListener('ended', () => {
                if (activeAudio === audio) stopTtsPlayback();
            });
            audio.addEventListener('error', () => {
                if (activeAudio === audio) stopTtsPlayback();
            });

            const p = audio.play();
            if (p && typeof p.then === 'function') {
                p.then(() => {
                    if (activeAudio === audio) {
                        isTtsPlaying = true;
                        musicManager.duck(duckMs);
                    }
                }).catch(() => {
                    if (activeAudio === audio) stopTtsPlayback();
                });
            } else {
                isTtsPlaying = true;
                musicManager.duck(duckMs);
            }
        } catch {
            stopTtsPlayback();
        }
    }

    $: if (ttsMeta?.clipId && ttsMeta.clipId !== playedClipId) {
        playedClipId = ttsMeta.clipId;
        startTtsPlayback(ttsMeta);
    }

    onDestroy(() => {
        stopTtsPlayback();
    });

    $: podiumCountdownText = ($t.podiumInSeconds || 'Podium in {seconds}s').replace('{seconds}', String(remainingSec));
</script>

<style>
    @keyframes spotlightEqPulse {
        0%, 100% { transform: scaleY(0.3); }
        50% { transform: scaleY(1); }
    }
    .spotlight-eq-bar {
        transform-origin: bottom;
        animation: spotlightEqPulse 0.6s ease-in-out infinite alternate;
    }
</style>

<!-- Strictly 100% hands-free Smart TV curtain (ZERO interactive buttons on TV canvas) -->
<main class="relative z-10 w-full lg:flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 items-stretch lg:overflow-hidden">
    {#if poster}
        <section class="{roasts.length > 0 ? 'lg:col-span-6' : 'lg:col-span-12'} min-w-0 flex items-center justify-center">
            <FinalePosterCard {poster} size="tv" />
        </section>
    {/if}

    {#if roasts.length > 0}
        <section class="{poster ? 'lg:col-span-6' : 'lg:col-span-10 lg:col-start-2'} min-w-0 host-panel-surface border-2 border-fuchsia-400/75 cut-md p-4 sm:p-5 2xl:p-6 flex flex-col justify-between gap-3">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#332e59] pb-2 flex-shrink-0">
                <span class="font-display text-xs sm:text-sm 2xl:text-base text-fuchsia-300 uppercase tracking-widest">
                    🎤 {$t.aiMcSpotlightHeader || 'AI MC // FINALE SPOTLIGHT'}
                </span>

                {#if isTtsPlaying}
                    <span class="cut-sm px-2.5 py-1 bg-fuchsia-500/20 border border-fuchsia-400 text-fuchsia-200 font-display text-[11px] 2xl:text-xs uppercase tracking-wider inline-flex items-center gap-2">
                        <span class="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
                            <span class="spotlight-eq-bar w-1 h-3 bg-cyan-300 rounded-sm" style="animation-delay: 0ms;"></span>
                            <span class="spotlight-eq-bar w-1 h-3 bg-fuchsia-300 rounded-sm" style="animation-delay: 140ms;"></span>
                            <span class="spotlight-eq-bar w-1 h-3 bg-amber-300 rounded-sm" style="animation-delay: 260ms;"></span>
                        </span>
                        <span>{$t.aiAnnouncerLive || 'AI ANNOUNCER'}</span>
                    </span>
                {:else}
                    <span class="cut-sm px-2.5 py-1 bg-cyan-950/60 border border-cyan-400/50 text-cyan-200 font-display text-[11px] 2xl:text-xs uppercase tracking-wider inline-flex items-center gap-1.5">
                        <ArcadeIcon name="sparkles" className="w-3.5 h-3.5" />
                        <span>{$t.finaleRecapBadge || 'FINALE RECAP'}</span>
                    </span>
                {/if}
            </div>

            <!-- Unclipped Full Roast Cards (Zero Ellipsis) -->
            <div class="flex-1 flex flex-col justify-center gap-3 2xl:gap-4 min-h-0">
                {#each roasts.slice(0, 2) as card, idx}
                    <div class="cut-sm p-3.5 sm:p-4 2xl:p-5 bg-[#0a0914] border-2 {idx === 0 ? 'border-fuchsia-500/60' : 'border-amber-400/55'} space-y-1.5 text-left">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <span class="font-display text-xs sm:text-sm 2xl:text-base uppercase tracking-wider {idx === 0 ? 'text-fuchsia-300' : 'text-amber-300'}">
                                {card.badge || ''}
                            </span>
                            {#if card.context}
                                <span class="font-mono text-xs 2xl:text-sm text-slate-400">
                                    {card.context}
                                </span>
                            {/if}
                        </div>
                        <p class="text-sm sm:text-base xl:text-lg 2xl:text-xl font-sans font-semibold text-slate-100 leading-snug m-0">
                            {card.text || ''}
                        </p>
                    </div>
                {/each}
            </div>

            <!-- Purely Informational Progress Footer (Zero Buttons) -->
            <div class="cut-sm px-3 py-2 bg-[#070610] border border-[#332e59] space-y-1.5 flex-shrink-0">
                <div class="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                    <span class="text-cyan-300 truncate">
                        {#if ttsMeta?.voice}
                            🎙️ {ttsMeta.voice}
                        {:else}
                            ✨ {$t.finaleSpotlightTitle || 'FINALE SPOTLIGHT'}
                        {/if}
                    </span>
                    <span class="{isTtsPlaying ? 'text-amber-300 font-bold' : 'text-slate-400'}">
                        {podiumCountdownText}
                    </span>
                </div>
                <div class="w-full h-1.5 rounded-full bg-[#1e1b38] overflow-hidden">
                    <div
                        class="h-full transition-all duration-150"
                        style="width: {isTtsPlaying && audioProgressPct > 0 ? audioProgressPct : countdownProgressPct}%; background: linear-gradient(90deg, #00cffd, #ff00a8);"
                    ></div>
                </div>
            </div>
        </section>
    {/if}
</main>
