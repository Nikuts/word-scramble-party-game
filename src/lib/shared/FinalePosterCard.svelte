<!-- src/lib/shared/FinalePosterCard.svelte -->
<script>
    import PixelAvatar from './PixelAvatar.svelte';
    import {
        getFallbackPosterImageUrl,
        sanitizeHexColor,
        selectFallbackPosterArtId
    } from '../../../shared/posterUtils.js';

    export let poster;
    export let size = 'tv'; // 'tv' | 'mobile' | 'modal' | 'history'

    let imgLoadFailed = false;
    let lastImageUrl = '';

    $: accent = sanitizeHexColor(poster?.accent, '#FF00A8');
    $: secondary = sanitizeHexColor(poster?.secondary, '#00CFFD');
    $: posterImgSrc = poster?.imageUrl || getFallbackPosterImageUrl(selectFallbackPosterArtId(poster || {}));
    $: if (posterImgSrc !== lastImageUrl) {
        lastImageUrl = posterImgSrc;
        imgLoadFailed = false;
    }
    $: isCompact = size === 'mobile' || size === 'modal';
    $: isTv = size === 'tv';
</script>

{#if poster}
    <div
        class="w-full {isTv ? 'max-w-[460px] 2xl:max-w-[560px]' : (size === 'history' ? 'max-w-lg mx-auto' : 'max-w-sm mx-auto')} cut-md border-2 {isCompact ? 'p-2.5 space-y-2' : 'p-3 sm:p-4 2xl:p-5 space-y-2.5 2xl:space-y-3'} bg-[#090814] shadow-2xl text-left"
        style="border-color: {accent};"
    >
        <div class="flex items-center justify-between gap-2 {isCompact ? 'text-[10px]' : 'text-xs 2xl:text-sm'} font-mono font-bold uppercase">
            <span class="truncate" style="color: {accent};">{poster.genre || ''}</span>
            <span class="cut-sm {isCompact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px] 2xl:text-xs'} shrink-0" style="background: {secondary}; color: #090814;">
                {poster.stamp || ''}
            </span>
        </div>

        <div class="cut-sm overflow-hidden border border-white/15 bg-[#05040b] w-full aspect-[4/3] {isTv ? 'max-h-[235px] xl:max-h-[275px] 2xl:max-h-[340px]' : (size === 'mobile' ? 'max-h-[210px]' : '')}">
            {#if !imgLoadFailed}
                <img
                    src={posterImgSrc}
                    alt={poster.title || 'Finale Poster'}
                    crossorigin="anonymous"
                    class="w-full h-full object-cover object-center block"
                    loading="eager"
                    decoding="async"
                    on:error={() => { imgLoadFailed = true; }}
                />
            {:else}
                <div class="w-full h-full flex items-center justify-center" style="background: radial-gradient(circle at 50% 45%, {accent}44, #090814 75%);">
                    <span class="font-display text-xl uppercase tracking-widest text-white/40">{poster.finaleMode || 'FINALE'}</span>
                </div>
            {/if}
        </div>

        <div class="text-center space-y-0.5 sm:space-y-1">
            <div class="font-display {isCompact ? 'text-sm sm:text-base' : 'text-lg sm:text-xl 2xl:text-2xl'} uppercase tracking-wide text-white leading-tight break-words">
                {poster.title || ''}
            </div>
            {#if poster.tagline}
                <p class="{isCompact ? 'text-xs' : 'text-xs sm:text-sm 2xl:text-base'} text-slate-300 m-0 leading-snug break-words">
                    {poster.tagline}
                </p>
            {/if}
        </div>

        <div class="pt-1.5 sm:pt-2 border-t border-[#2e294e] flex items-center justify-between gap-2 {isCompact ? 'text-[11px]' : 'text-xs 2xl:text-sm'}">
            <div class="flex items-center gap-2 font-display text-amber-300 min-w-0">
                <div class="{isCompact ? 'w-5 h-5' : 'w-6 h-6 2xl:w-7 2xl:h-7'} flex-shrink-0">
                    <PixelAvatar avatar={poster.creatorAvatar || '🦊'} decorative={true} />
                </div>
                <span class="truncate">{poster.creatorName || ''}</span>
            </div>
            {#if poster.critic}
                <span class="font-mono italic truncate text-right" style="color: {accent};">{poster.critic}</span>
            {/if}
        </div>
    </div>
{/if}
