<!-- src/lib/views/host_game/HostTopHud.svelte -->
<script>
    import { t, tvMode, toggleTvMode, musicMuted, toggleMusicMuted, orientationHintDismissed } from '../../../stores.js';
    import ArcadeIcon from '../../shared/ArcadeIcon.svelte';

    export let leftBorderClass = 'border-[color:rgba(var(--color-primary-rgb),0.65)]';
    export let rightBorderClass = 'border-[color:rgba(var(--color-secondary-rgb),0.65)]';
    export let actionLabel = '';
    export let actionTitle = '';
    export let actionAriaLabel = '';
    export let actionVariant = 'default'; // 'danger' | 'default'
    export let onAction = () => {};
    export let showOrientationHint = true;

    $: resolvedActionClasses = actionVariant === 'danger'
        ? 'bg-rose-950/35 border-rose-500/45 hover:border-danger hover:bg-rose-950/80 text-rose-200'
        : 'host-card-surface border-[color:var(--color-surface-border)] hover:border-danger hover:bg-rose-950/70 text-slate-300 hover:text-rose-200';
</script>

{#if showOrientationHint && !$orientationHintDismissed}
    <div class="lg:hidden w-full cut-sm bg-cyan-950/90 border border-cyan-400 text-cyan-200 px-3 py-1.5 flex items-center justify-between text-xs font-display flex-shrink-0">
        <div class="flex items-center gap-2 min-w-0">
            <ArcadeIcon name="rotate" className="w-3.5 h-3.5 flex-shrink-0" />
            <span class="truncate">{$t.rotateDeviceHint || 'Tip: Rotate device to landscape for full display view'}</span>
        </div>
        <button
            type="button"
            class="text-cyan-300 hover:text-white min-w-[36px] min-h-[36px] -my-1 -mr-1.5 flex items-center justify-center text-xs font-bold cursor-pointer flex-shrink-0"
            on:click={() => orientationHintDismissed.set(true)}
            aria-label={$t.dismissHint || 'Dismiss orientation hint'}
        >
            <ArcadeIcon name="close" className="w-4 h-4" />
        </button>
    </div>
{/if}

<header class="relative z-20 flex-shrink-0 w-full flex items-center justify-between gap-1 sm:gap-2">
    <div class="flex-1 min-w-0 min-h-[40px] sm:min-h-[42px] 2xl:min-h-[48px] cut-sm host-hud-surface border {leftBorderClass} px-2 sm:px-4 2xl:px-5 py-1.5 sm:py-2 2xl:py-2.5 flex items-center justify-between gap-1.5 sm:gap-2">
        <slot name="left" />
    </div>

    <div class="flex-shrink-0">
        <slot name="center" />
    </div>

    <div class="flex-1 min-w-0 min-h-[40px] sm:min-h-[42px] 2xl:min-h-[48px] cut-sm host-hud-surface border {rightBorderClass} px-1 sm:px-3 lg:px-4 2xl:px-5 py-1.5 sm:py-2 2xl:py-2.5 flex items-center justify-between gap-1 sm:gap-2">
        <slot name="right-status" />
        <div class="flex items-center gap-1 sm:gap-1.5 flex-shrink-0 ml-auto">
            <button
                type="button"
                on:click={toggleTvMode}
                class="cut-sm min-w-[34px] min-h-[34px] sm:min-w-0 sm:min-h-0 p-1.5 sm:px-2.5 sm:py-1 lg:px-3 2xl:px-3.5 2xl:py-1.5 host-card-surface border text-xs sm:text-sm 2xl:text-base font-display transition-colors flex items-center justify-center gap-1.5 cursor-pointer flex-shrink-0 {$tvMode ? 'border-primary text-primary' : 'border-[color:var(--color-surface-border)] text-slate-300 hover:text-white'}"
                title={$t.tvModeDesc}
                aria-label={$t.tvLowPowerMode || 'Toggle TV Mode'}
            >
                <ArcadeIcon name="tv" className="w-3.5 h-3.5 2xl:w-4 2xl:h-4" />
                <span class="hidden sm:inline">{$tvMode ? ($t.tvOn || 'TV ON') : ($t.tvOff || 'TV OFF')}</span>
            </button>
            <button
                type="button"
                on:click={toggleMusicMuted}
                class="cut-sm min-w-[34px] min-h-[34px] sm:min-w-0 sm:min-h-0 p-1.5 sm:px-2.5 sm:py-1.5 2xl:px-3 2xl:py-1.5 host-card-surface border transition-colors flex items-center justify-center cursor-pointer flex-shrink-0 {$musicMuted ? 'border-[color:var(--color-surface-border)] text-slate-400 hover:text-white' : 'border-emerald-400/70 text-emerald-300 hover:text-emerald-200'}"
                title={$musicMuted ? ($t.musicOff || 'Music Off') : ($t.musicOn || 'Music On')}
                aria-label={$t.toggleMusic || 'Toggle music'}
                aria-pressed={!$musicMuted}
                data-testid="music-toggle-btn"
            >
                <ArcadeIcon name={$musicMuted ? 'music-off' : 'music'} className="w-3.5 h-3.5 2xl:w-4 2xl:h-4" />
            </button>
            <button
                type="button"
                on:click={onAction}
                class="cut-sm min-w-[34px] min-h-[34px] sm:min-w-0 sm:min-h-0 p-1.5 lg:px-3 lg:py-1 2xl:px-3.5 2xl:py-1.5 border text-xs sm:text-sm 2xl:text-base font-display transition-colors cursor-pointer flex items-center justify-center gap-1.5 flex-shrink-0 {resolvedActionClasses}"
                title={actionTitle}
                aria-label={actionAriaLabel || actionTitle}
            >
                <ArcadeIcon name="close" className="w-3.5 h-3.5 2xl:w-4 2xl:h-4" />
                <span class="hidden lg:inline">{actionLabel}</span>
            </button>
        </div>
    </div>
</header>
