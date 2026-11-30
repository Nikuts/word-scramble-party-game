<!-- src/lib/views/host_game/HostPodium.svelte -->
<script>
    import { onMount, onDestroy } from 'svelte';
    import { t, language, gameState, gamePlayers, tvMode } from '../../../stores.js';
    import { formatWinsLabel } from '../../../ui_text.js';
    import { getOrderedAccolades, formatAccoladeStat, stripLeadingEmoji } from '../../accolades.js';
    import PixelAvatar from '../../shared/PixelAvatar.svelte';
    import ArcadeIcon from '../../shared/ArcadeIcon.svelte';
    import { TIMEOUT_ANSWER_PLACEHOLDER } from '../../../../shared/config.js';

    export let displayedScores = {};

    let viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1280;
    let prefersReducedMotion = false;
    let currentPage = 0;
    let isPaginationPaused = false;
    let paginationTimer = null;

    $: sortedPlayers = [...$gamePlayers].sort((a, b) => (b.score || 0) - (a.score || 0));
    $: firstPlace = sortedPlayers[0];
    $: secondPlace = sortedPlayers[1];
    $: thirdPlace = sortedPlayers[2];
    $: restOfPlayers = sortedPlayers.slice(3);
    $: sups = $gameState?.superlatives;
    $: earnedAccolades = getOrderedAccolades(sups, $gamePlayers);
    $: staticFitLimit = viewportWidth >= 1536 ? 5 : 4;
    $: needsScroll = viewportWidth >= 1024 && earnedAccolades.length > staticFitLimit;
    $: usePaginatedMode = needsScroll && ($tvMode || prefersReducedMotion);
    $: useMarqueeMode = needsScroll && !usePaginatedMode;
    $: totalPages = usePaginatedMode ? Math.max(1, Math.ceil(earnedAccolades.length / staticFitLimit)) : 1;
    $: if (currentPage >= totalPages) currentPage = 0;
    $: visiblePaginatedAccolades = usePaginatedMode
        ? earnedAccolades.slice(currentPage * staticFitLimit, (currentPage + 1) * staticFitLimit)
        : [];
    $: marqueeDurationSeconds = Math.max(24, Math.round(earnedAccolades.length * 4.5));

    function resetPaginationTimer() {
        if (paginationTimer) {
            clearInterval(paginationTimer);
            paginationTimer = null;
        }
        if (usePaginatedMode && totalPages > 1 && !isPaginationPaused) {
            paginationTimer = setInterval(() => {
                currentPage = (currentPage + 1) % totalPages;
            }, 6000);
        }
    }

    $: usePaginatedMode, totalPages, isPaginationPaused, resetPaginationTimer();

    onMount(() => {
        const updateWidth = () => {
            viewportWidth = window.innerWidth;
        };
        window.addEventListener('resize', updateWidth);

        let mql = null;
        let onMotionChange = null;
        if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
            mql = window.matchMedia('(prefers-reduced-motion: reduce)');
            prefersReducedMotion = mql.matches;
            onMotionChange = (e) => { prefersReducedMotion = e.matches; };
            if (typeof mql.addEventListener === 'function') {
                mql.addEventListener('change', onMotionChange);
            } else if (typeof mql.addListener === 'function') {
                mql.addListener(onMotionChange);
            }
        }

        return () => {
            window.removeEventListener('resize', updateWidth);
            if (mql && onMotionChange) {
                if (typeof mql.removeEventListener === 'function') {
                    mql.removeEventListener('change', onMotionChange);
                } else if (typeof mql.removeListener === 'function') {
                    mql.removeListener(onMotionChange);
                }
            }
        };
    });

    onDestroy(() => {
        if (paginationTimer) clearInterval(paginationTimer);
    });

    $: allBattles = (() => {
        const seen = new Set();
        return [...($gameState?.battleHistory || []), ...($gameState?.battleSchedule || [])].filter(b => {
            if (!b) return false;
            if (!b.id) return true;
            if (seen.has(b.id)) return false;
            seen.add(b.id);
            return true;
        });
    })();

    function didWinOrTie(battle, playerId) {
        return battle.winnerId === playerId || (!battle.winnerId && (battle.scoreBreakdown?.[playerId]?.winBonus || 0) > 0);
    }

    function getWinsCount(playerId) {
        if (!playerId) return 0;
        let count = 0;
        for (const b of allBattles) {
            if (didWinOrTie(b, playerId)) count++;
        }
        return count;
    }

    function getStandingsRank(score) {
        const val = score || 0;
        return sortedPlayers.filter(pl => (pl.score || 0) > val).length + 1;
    }

    function getChampionQuote(playerId) {
        if (!playerId) return '';
        let bestWinPts = -1;
        let bestWinQuote = '';
        let bestTiePts = -1;
        let tieQuote = '';
        for (const b of allBattles) {
            if (!b.answers?.[playerId]) continue;
            const raw = b.answers[playerId];
            let formatted = '';
            if (typeof raw === 'string' && raw !== TIMEOUT_ANSWER_PLACEHOLDER) formatted = raw;
            else if (typeof raw === 'object' && raw !== null && raw.title && raw.title !== TIMEOUT_ANSWER_PLACEHOLDER) {
                formatted = `${raw.title}${raw.tagline ? ` — ${raw.tagline}` : ''}`;
            }
            if (!formatted) continue;
            const pts = b.pointsAwarded?.[playerId] || 0;
            if (b.winnerId === playerId) {
                if (pts >= bestWinPts) {
                    bestWinPts = pts;
                    bestWinQuote = formatted;
                }
            } else if (didWinOrTie(b, playerId) && pts >= bestTiePts) {
                bestTiePts = pts;
                tieQuote = formatted;
            }
        }
        return bestWinQuote || tieQuote;
    }

    $: firstWins = getWinsCount(firstPlace?.id);
    $: secondWins = getWinsCount(secondPlace?.id);
    $: thirdWins = getWinsCount(thirdPlace?.id);
    $: champQuote = getChampionQuote(firstPlace?.id);
</script>

<!-- Prototype v5 Split-Stage Trophy Cards Podium + Compact Full Standings + Accolades Strip -->
<div class="relative z-10 w-full lg:min-h-0 lg:flex-1 flex flex-col justify-between gap-2 sm:gap-2.5 select-none font-sans lg:overflow-hidden box-border">

    <!-- Upper Split Stage: Left Tall Trophy Cards + Right Full Standings (#4-#14) -->
    <div class="lg:flex-1 lg:min-h-0 w-full grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-3 items-stretch">

        <!-- Top 3 Trophy Cards -->
        <section class="{restOfPlayers.length > 0 ? 'lg:col-span-6' : 'lg:col-span-12 max-w-6xl 2xl:max-w-7xl mx-auto w-full'} min-w-0 flex items-end justify-center gap-2 sm:gap-3 2xl:gap-4 py-1">

            <!-- #2 Runner Up -->
            {#if secondPlace}
                {@const pScore = displayedScores[secondPlace.id] ?? secondPlace.score ?? 0}
                <div class="flex-1 min-w-0 h-[78%] min-h-[11.5rem] lg:min-h-[13.125rem] cut-md bg-gradient-to-b from-slate-700/70 via-[#15182d] to-[#0d0e1c] border-2 border-slate-300/80 p-2.5 sm:p-3 2xl:p-5 flex flex-col items-center justify-between text-center">
                    <span class="cut-sm px-2.5 py-0.5 2xl:px-3.5 2xl:py-1 bg-slate-200 text-black font-display text-[10px] sm:text-xs 2xl:text-sm tracking-wider uppercase whitespace-nowrap">
                        {$t.runnerUpBadge || '#2 · RUNNER UP'}
                    </span>

                    <div class="flex flex-col items-center my-auto py-1">
                        <div class="w-14 h-14 sm:w-16 sm:h-16 xl:w-20 xl:h-20 2xl:w-28 2xl:h-28 mb-1.5 2xl:mb-2.5">
                            <PixelAvatar avatar={secondPlace.avatar} className="w-full h-full" />
                        </div>
                        <span class="font-display text-base sm:text-xl 2xl:text-2xl text-white truncate max-w-full block">{secondPlace.name}</span>
                        <span class="font-mono text-base sm:text-xl xl:text-2xl 2xl:text-3xl font-extrabold text-slate-200 mt-0.5">
                            {pScore.toLocaleString()} <span class="text-xs 2xl:text-sm text-slate-400 font-display">{$t.pts || 'PTS'}</span>
                        </span>
                    </div>

                    {#if secondWins > 0}
                        <div class="text-xs 2xl:text-sm font-mono text-slate-300 uppercase tracking-wider border-t border-slate-600/50 pt-1 2xl:pt-1.5 w-full truncate">
                            {formatWinsLabel(secondWins, $t, $language)}
                        </div>
                    {:else}
                        <span class="font-display text-2xl lg:text-3xl 2xl:text-5xl text-slate-300 opacity-25 select-none leading-none">#2</span>
                    {/if}
                </div>
            {/if}

            <!-- #1 Champion (Tallest Gold Card) -->
            {#if firstPlace}
                {@const pScore = displayedScores[firstPlace.id] ?? firstPlace.score ?? 0}
                <div class="flex-[1.2] min-w-0 h-[96%] min-h-[14rem] lg:min-h-[15.625rem] cut-md bg-gradient-to-b from-amber-500/30 via-amber-950/35 to-[#100c14] border-2 border-amber-300 flex flex-col items-center justify-between text-center overflow-hidden">
                    <div class="w-full bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 text-black py-1.5 2xl:py-2 px-2 flex items-center justify-center gap-1.5 font-display text-[10px] sm:text-xs 2xl:text-sm tracking-wider uppercase flex-shrink-0">
                        <ArcadeIcon name="crown" className="w-3.5 h-3.5 sm:w-4 sm:h-4 2xl:w-5 2xl:h-5 flex-shrink-0" />
                        <span class="truncate">{$t.firstPlaceChampion || '1ST PLACE · CHAMPION'}</span>
                    </div>

                    <div class="flex flex-col items-center my-auto px-2 2xl:px-4 py-1">
                        <div class="w-16 h-16 sm:w-20 sm:h-20 xl:w-28 xl:h-28 2xl:w-36 2xl:h-36 mb-1.5 2xl:mb-3">
                            <PixelAvatar avatar={firstPlace.avatar} className="w-full h-full" />
                        </div>
                        <span class="font-display text-lg sm:text-2xl xl:text-3xl 2xl:text-4xl text-amber-200 truncate max-w-full block">{firstPlace.name}</span>
                        <span class="font-mono text-xl sm:text-2xl xl:text-3xl 2xl:text-4xl font-extrabold text-amber-300 mt-0.5 2xl:mt-1">
                            {pScore.toLocaleString()} <span class="text-xs sm:text-sm 2xl:text-base text-amber-200 font-display">{$t.pts || 'PTS'}</span>
                        </span>
                    </div>

                    <div class="w-full px-2 2xl:px-4 pb-2 2xl:pb-3 flex-shrink-0">
                        {#if champQuote || firstWins > 0}
                            <div class="cut-sm bg-[#090812] border border-amber-400/60 px-2.5 py-1.5 2xl:px-3.5 2xl:py-2 text-[10px] sm:text-xs 2xl:text-sm font-mono text-amber-200 flex flex-col items-center gap-1">
                                {#if champQuote}
                                    <p class="line-clamp-2 leading-tight m-0 text-amber-100">"{champQuote}"</p>
                                {/if}
                                {#if firstWins > 0}
                                    <span class="text-[10px] sm:text-xs 2xl:text-sm font-display text-amber-300 uppercase tracking-wider leading-none whitespace-nowrap">
                                        {formatWinsLabel(firstWins, $t, $language)}
                                    </span>
                                {/if}
                            </div>
                        {:else}
                            <span class="font-display text-2xl lg:text-4xl 2xl:text-5xl text-amber-300 opacity-25 select-none leading-none block pb-1">#1</span>
                        {/if}
                    </div>
                </div>
            {/if}

            <!-- #3 Podium -->
            {#if thirdPlace}
                {@const pScore = displayedScores[thirdPlace.id] ?? thirdPlace.score ?? 0}
                <div class="flex-1 min-w-0 h-[70%] min-h-[10.3rem] lg:min-h-[11.5rem] cut-md bg-gradient-to-b from-amber-700/45 via-[#1c1218] to-[#0e0b16] border-2 border-amber-500/80 p-2.5 sm:p-3 2xl:p-5 flex flex-col items-center justify-between text-center">
                    <span class="cut-sm px-2.5 py-0.5 2xl:px-3.5 2xl:py-1 bg-amber-600 text-amber-50 font-display text-[10px] sm:text-xs 2xl:text-sm tracking-wider uppercase whitespace-nowrap">
                        {$t.podiumThirdBadge || '#3 · PODIUM'}
                    </span>

                    <div class="flex flex-col items-center my-auto py-1">
                        <div class="w-12 h-12 sm:w-16 sm:h-16 xl:w-[4.5rem] xl:h-[4.5rem] 2xl:w-24 2xl:h-24 mb-1.5 2xl:mb-2.5">
                            <PixelAvatar avatar={thirdPlace.avatar} className="w-full h-full" />
                        </div>
                        <span class="font-display text-base sm:text-lg 2xl:text-2xl text-amber-200 truncate max-w-full block">{thirdPlace.name}</span>
                        <span class="font-mono text-base sm:text-lg xl:text-xl 2xl:text-2xl font-extrabold text-amber-400 mt-0.5">
                            {pScore.toLocaleString()} <span class="text-xs 2xl:text-sm text-slate-400 font-display">{$t.pts || 'PTS'}</span>
                        </span>
                    </div>

                    {#if thirdWins > 0}
                        <div class="text-xs 2xl:text-sm font-mono text-amber-300/85 uppercase tracking-wider border-t border-amber-700/40 pt-1 2xl:pt-1.5 w-full truncate">
                            {formatWinsLabel(thirdWins, $t, $language)}
                        </div>
                    {:else}
                        <span class="font-display text-2xl lg:text-3xl 2xl:text-5xl text-amber-400 opacity-25 select-none leading-none">#3</span>
                    {/if}
                </div>
            {/if}
        </section>

        <!-- Right Panel: Full Standings (#4-#14) -->
        {#if restOfPlayers.length > 0}
            {@const isCompactRoster = restOfPlayers.length > 6}
            {@const isSmallRest = restOfPlayers.length <= 4}
            <section class="lg:col-span-6 min-w-0 host-panel-surface border-2 border-[color:rgba(var(--color-primary-rgb),0.55)] cut-md p-3 sm:p-4 2xl:p-5 flex flex-col lg:min-h-0">
                <div class="flex items-center justify-between border-b border-[#332e59] pb-1.5 mb-2 2xl:pb-2 2xl:mb-3 flex-shrink-0">
                    <span class="text-xs sm:text-sm 2xl:text-base font-display uppercase tracking-widest text-cyan-300">
                        // {$t.fullStandingsPts || 'FULL STANDINGS (PTS)'}
                    </span>
                    <span class="text-xs 2xl:text-sm font-mono text-slate-400 font-bold">
                        {restOfPlayers.length === 1 ? '#4' : `#4 - #${sortedPlayers.length}`}
                    </span>
                </div>

                <div class="lg:flex-1 lg:min-h-0 lg:overflow-y-auto grid content-start {restOfPlayers.length >= 3 ? 'lg:content-stretch lg:auto-rows-fr' : ''} {isSmallRest ? 'grid-cols-1 gap-2.5 xl:gap-3 2xl:gap-4' : (restOfPlayers.length > 3 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1')} {!isSmallRest ? (isCompactRoster ? 'gap-2 xl:gap-2.5 2xl:gap-3.5' : 'gap-2.5 xl:gap-3 2xl:gap-4') : ''}">
                    {#each restOfPlayers as p (p.id)}
                        {@const pScore = displayedScores[p.id] ?? p.score}
                        {@const compRank = getStandingsRank(p.score)}
                        <div class="flex items-center justify-between {isSmallRest ? 'px-4 py-3 lg:py-3.5 2xl:px-6 2xl:py-5' : (isCompactRoster ? 'px-3 py-1.5 xl:px-4 xl:py-2 2xl:px-5 2xl:py-3' : 'px-3.5 py-2 xl:px-4 xl:py-2.5 2xl:px-5 2xl:py-3.5')} cut-sm bg-[#0a0914] border border-[#332e59] min-w-0 min-h-0">
                            <div class="flex items-center {isSmallRest ? 'gap-3 2xl:gap-4' : 'gap-2.5 xl:gap-3 2xl:gap-4'} min-w-0">
                                <span class="font-mono {isSmallRest ? 'text-sm sm:text-base 2xl:text-2xl' : (isCompactRoster ? 'text-xs sm:text-sm xl:text-base 2xl:text-xl' : 'text-xs sm:text-sm xl:text-base 2xl:text-xl')} font-bold text-slate-400 flex-shrink-0">#{compRank}</span>
                                <div class="{isSmallRest ? 'w-8 h-8 lg:w-10 lg:h-10 2xl:w-14 2xl:h-14' : (isCompactRoster ? 'w-7 h-7 sm:w-8 sm:h-8 xl:w-9 xl:h-9 2xl:w-12 2xl:h-12' : 'w-8 h-8 xl:w-10 xl:h-10 2xl:w-12 2xl:h-12')} flex-shrink-0">
                                    <PixelAvatar avatar={p.avatar} className="w-full h-full" />
                                </div>
                                <span class="font-display {isSmallRest ? 'text-sm sm:text-base 2xl:text-2xl' : (isCompactRoster ? 'text-xs sm:text-sm xl:text-base 2xl:text-xl' : 'text-xs sm:text-sm xl:text-base 2xl:text-xl')} text-slate-100 truncate block">{p.name}</span>
                            </div>
                            <span class="font-mono {isSmallRest ? 'text-sm sm:text-lg 2xl:text-2xl' : (isCompactRoster ? 'text-sm sm:text-base xl:text-lg 2xl:text-2xl' : 'text-sm sm:text-base xl:text-xl 2xl:text-2xl')} font-bold text-cyan-300 flex-shrink-0 pl-2">
                                {pScore.toLocaleString()}
                            </span>
                        </div>
                    {/each}
                </div>
            </section>
        {/if}
    </div>

    <!-- Bottom Full-Width Accolades Banner (Static, Horizontal Marquee, or TV Paginated) -->
    {#if earnedAccolades.length > 0}
        <section
            class="w-full min-w-0 overflow-hidden host-panel-surface border-2 border-amber-400/75 cut-md px-3 sm:px-4 2xl:px-5 {usePaginatedMode ? 'py-2 2xl:py-3.5' : 'py-2.5 sm:py-3 2xl:py-4'} flex-shrink-0"
            role={needsScroll ? 'region' : undefined}
            aria-roledescription={needsScroll ? 'carousel' : undefined}
            aria-label={$t.accoladesStripLabel || $t.superlativesTitle || 'Match Accolades & Awards'}
        >
            <h2 class="text-xs sm:text-sm 2xl:text-base font-display text-amber-300 uppercase tracking-widest text-center mb-1.5 2xl:mb-2.5 inline-flex items-center justify-center gap-2 w-full">
                <ArcadeIcon name="trophy" className="w-3.5 h-3.5 sm:w-4 sm:h-4 2xl:w-5 2xl:h-5" />
                <span>{$t.superlativesTitle || 'POST-GAME ACCOLADES & MATCH AWARDS'}</span>
            </h2>

            {#if useMarqueeMode}
                <div class="accolades-marquee-viewport" data-testid="accolades-marquee">
                    <div class="accolades-marquee-track" style="--marquee-duration: {marqueeDurationSeconds}s;">
                        <div class="accolades-marquee-group">
                            {#each earnedAccolades as item (item.key)}
                                {@const statText = formatAccoladeStat(item.key, item.award, $t, $language, $gamePlayers)}
                                {@const visibleWinners = item.winners.slice(0, 2)}
                                {@const extraCount = item.winners.length - visibleWinners.length}
                                <div
                                    class="w-[14rem] xl:w-[15.5rem] 2xl:w-[18.5rem] flex-shrink-0 px-2.5 py-2 2xl:px-3.5 2xl:py-3 cut-sm bg-[#0a0914] border border-[#332e59] flex flex-col justify-between items-center text-center min-w-0"
                                    title={item.winners.map(w => w.name).join(', ')}
                                >
                                    <div class="flex items-center justify-center gap-1.5 mb-1 max-w-full whitespace-nowrap overflow-hidden">
                                        {#each visibleWinners as p (p.id)}
                                            <div class="flex items-center gap-1 min-w-0">
                                                <div class="w-5 h-5 sm:w-6 sm:h-6 2xl:w-8 2xl:h-8 flex-shrink-0"><PixelAvatar avatar={p.avatar} /></div>
                                                <span class="font-display text-xs sm:text-sm 2xl:text-base text-white truncate {visibleWinners.length > 1 ? 'max-w-[4.75rem] 2xl:max-w-[6.25rem]' : 'max-w-[8.5rem] 2xl:max-w-[11rem]'}">{p.name}</span>
                                            </div>
                                        {/each}
                                        {#if extraCount > 0}
                                            <span class="cut-sm px-1.5 py-0.5 bg-[#15132b] border border-amber-400/60 font-mono text-[10px] font-bold text-amber-200 flex-shrink-0">+{extraCount}</span>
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
                            {/each}
                        </div>
                        <div class="accolades-marquee-group" aria-hidden="true">
                            {#each earnedAccolades as item (`dup-${item.key}`)}
                                {@const statText = formatAccoladeStat(item.key, item.award, $t, $language, $gamePlayers)}
                                {@const visibleWinners = item.winners.slice(0, 2)}
                                {@const extraCount = item.winners.length - visibleWinners.length}
                                <div class="w-[14rem] xl:w-[15.5rem] 2xl:w-[18.5rem] flex-shrink-0 px-2.5 py-2 2xl:px-3.5 2xl:py-3 cut-sm bg-[#0a0914] border border-[#332e59] flex flex-col justify-between items-center text-center min-w-0">
                                    <div class="flex items-center justify-center gap-1.5 mb-1 max-w-full whitespace-nowrap overflow-hidden">
                                        {#each visibleWinners as p (p.id)}
                                            <div class="flex items-center gap-1 min-w-0">
                                                <div class="w-5 h-5 sm:w-6 sm:h-6 2xl:w-8 2xl:h-8 flex-shrink-0"><PixelAvatar avatar={p.avatar} /></div>
                                                <span class="font-display text-xs sm:text-sm 2xl:text-base text-white truncate {visibleWinners.length > 1 ? 'max-w-[4.75rem] 2xl:max-w-[6.25rem]' : 'max-w-[8.5rem] 2xl:max-w-[11rem]'}">{p.name}</span>
                                            </div>
                                        {/each}
                                        {#if extraCount > 0}
                                            <span class="cut-sm px-1.5 py-0.5 bg-[#15132b] border border-amber-400/60 font-mono text-[10px] font-bold text-amber-200 flex-shrink-0">+{extraCount}</span>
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
                            {/each}
                        </div>
                    </div>
                </div>
            {:else if usePaginatedMode}
                <div
                    on:mouseenter={() => { isPaginationPaused = true; }}
                    on:mouseleave={() => { isPaginationPaused = false; }}
                    on:focusin={() => { isPaginationPaused = true; }}
                    on:focusout={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) isPaginationPaused = false; }}
                    role="group"
                    aria-label={$t.accoladesStripLabel || 'Match Accolades & Awards'}
                >
                    <div
                        data-testid="accolades-paginated"
                        class="grid grid-flow-col auto-cols-fr gap-2 sm:gap-2.5 text-center"
                    >
                        {#each visiblePaginatedAccolades as item (item.key)}
                            {@const statText = formatAccoladeStat(item.key, item.award, $t, $language, $gamePlayers)}
                            {@const visibleWinners = item.winners.slice(0, 2)}
                            {@const extraCount = item.winners.length - visibleWinners.length}
                            <div
                                class="px-2.5 py-1.5 2xl:px-3.5 2xl:py-2.5 cut-sm bg-[#0a0914] border border-[#332e59] flex flex-col justify-between items-center text-center min-w-0"
                                title={item.winners.map(w => w.name).join(', ')}
                            >
                                <div class="flex items-center justify-center gap-1.5 mb-1 max-w-full whitespace-nowrap overflow-hidden">
                                    {#each visibleWinners as p (p.id)}
                                        <div class="flex items-center gap-1 min-w-0">
                                            <div class="w-5 h-5 sm:w-6 sm:h-6 2xl:w-8 2xl:h-8 flex-shrink-0"><PixelAvatar avatar={p.avatar} /></div>
                                            <span class="font-display text-xs sm:text-sm 2xl:text-base text-white truncate {visibleWinners.length > 1 ? 'max-w-[4.75rem] 2xl:max-w-[6.25rem]' : 'max-w-[8.5rem] 2xl:max-w-[11rem]'}">{p.name}</span>
                                        </div>
                                    {/each}
                                    {#if extraCount > 0}
                                        <span class="cut-sm px-1.5 py-0.5 bg-[#15132b] border border-amber-400/60 font-mono text-[10px] font-bold text-amber-200 flex-shrink-0">+{extraCount}</span>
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
                        {/each}
                    </div>

                    {#if totalPages > 1}
                        <nav class="flex items-center justify-center gap-1 mt-1" aria-label={$t.accoladesStripLabel || 'Match Accolades & Awards'}>
                            {#each Array(totalPages) as _, pageIdx}
                                {@const isCurrent = pageIdx === currentPage}
                                <button
                                    type="button"
                                    data-testid="accolades-page-dot"
                                    on:click={() => { currentPage = pageIdx; }}
                                    aria-current={isCurrent ? 'true' : undefined}
                                    aria-label={($t.accoladesPageLabel || 'Show accolades page {n}').replace('{n}', pageIdx + 1)}
                                    class="min-w-[24px] min-h-[24px] px-1 flex items-center justify-center cursor-pointer touch-manipulation focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                                >
                                    <span class="block rounded-sm transition-all {isCurrent ? 'w-6 h-2 bg-amber-300 border border-white' : 'w-2.5 h-1.5 bg-slate-600 border border-slate-500'}"></span>
                                </button>
                            {/each}
                        </nav>
                        <p class="sr-only" role="status" aria-live="polite">{currentPage + 1} / {totalPages}</p>
                    {/if}
                </div>
            {:else}
                <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-flow-col lg:auto-cols-fr gap-2 sm:gap-2.5 text-center">
                    {#each earnedAccolades as item (item.key)}
                        {@const statText = formatAccoladeStat(item.key, item.award, $t, $language, $gamePlayers)}
                        {@const visibleWinners = item.winners.slice(0, 2)}
                        {@const extraCount = item.winners.length - visibleWinners.length}
                        <div
                            class="px-2.5 py-2 2xl:px-3.5 2xl:py-3 cut-sm bg-[#0a0914] border border-[#332e59] flex flex-col justify-between items-center text-center min-w-0"
                            title={item.winners.map(w => w.name).join(', ')}
                        >
                            <div class="flex items-center justify-center gap-1.5 mb-1 max-w-full whitespace-nowrap overflow-hidden">
                                {#each visibleWinners as p (p.id)}
                                    <div class="flex items-center gap-1 min-w-0">
                                        <div class="w-5 h-5 sm:w-6 sm:h-6 2xl:w-8 2xl:h-8 flex-shrink-0"><PixelAvatar avatar={p.avatar} /></div>
                                        <span class="font-display text-xs sm:text-sm 2xl:text-base text-white truncate {visibleWinners.length > 1 ? 'max-w-[4.75rem] 2xl:max-w-[6.25rem]' : 'max-w-[6rem] 2xl:max-w-[8.25rem]'}">{p.name}</span>
                                    </div>
                                {/each}
                                {#if extraCount > 0}
                                    <span class="cut-sm px-1.5 py-0.5 bg-[#15132b] border border-amber-400/60 font-mono text-[10px] font-bold text-amber-200 flex-shrink-0">+{extraCount}</span>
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
                    {/each}
                </div>
            {/if}
        </section>
    {/if}
</div>
