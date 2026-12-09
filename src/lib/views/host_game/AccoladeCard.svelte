<!-- src/lib/views/host_game/AccoladeCard.svelte -->
<script>
    import { t } from '../../../stores.js';
    import { stripLeadingEmoji } from '../../accolades.js';
    import PixelAvatar from '../../shared/PixelAvatar.svelte';
    import ArcadeIcon from '../../shared/ArcadeIcon.svelte';

    export let item;
    export let statText = '';
    export let cardClass = 'w-[14rem] xl:w-[15.5rem] 2xl:w-[18.5rem] flex-shrink-0 px-2.5 py-2 2xl:px-3.5 2xl:py-3';
    export let singleMaxWidthClass = 'max-w-[8.5rem] 2xl:max-w-[11rem]';

    $: visibleWinners = (item?.winners || []).slice(0, 2);
    $: extraCount = (item?.winners || []).length - visibleWinners.length;
</script>

<div
    class="{cardClass} cut-sm bg-[#0a0914] border border-[#332e59] flex flex-col justify-between items-center text-center min-w-0"
    title={(item?.winners || []).map(w => w.name).join(', ')}
>
    <div class="flex items-center justify-center {visibleWinners.length > 1 ? 'gap-1' : 'gap-1.5'} mb-1 max-w-full whitespace-nowrap overflow-hidden">
        {#each visibleWinners as p (p.id)}
            <div class="flex items-center gap-1 min-w-0">
                <div class="w-5 h-5 sm:w-6 sm:h-6 2xl:w-8 2xl:h-8 flex-shrink-0">
                    <PixelAvatar avatar={p.avatar} decorative={true} />
                </div>
                <span class="font-display text-xs sm:text-sm 2xl:text-base text-white truncate {visibleWinners.length > 1 ? 'max-w-[6rem] 2xl:max-w-[7.5rem]' : singleMaxWidthClass}">
                    {p.name}
                </span>
            </div>
        {/each}
        {#if extraCount > 0}
            <span class="cut-sm px-1.5 py-0.5 bg-[#15132b] border border-amber-400/60 font-mono text-[10px] font-bold text-amber-200 flex-shrink-0">
                +{extraCount}
            </span>
        {/if}
    </div>
    <span class="font-display text-xs sm:text-sm 2xl:text-base text-amber-300 inline-flex items-center justify-center gap-1.5 leading-tight truncate max-w-full">
        <ArcadeIcon name={item.icon} className="w-3.5 h-3.5 sm:w-4 sm:h-4 2xl:w-5 2xl:h-5 flex-shrink-0" />
        <span class="truncate">{stripLeadingEmoji($t[`${item.key}Title`] || item.key)}</span>
    </span>
    <span class="text-xs sm:text-sm 2xl:text-base font-mono font-bold text-slate-300 uppercase tracking-wider leading-tight mt-0.5 2xl:mt-1 truncate max-w-full">
        {statText}
    </span>
</div>
