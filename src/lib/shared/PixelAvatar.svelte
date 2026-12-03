<script>
    import { resolveAvatarSrc } from '../utils.js';
    export let avatar; // the emoji character
    export let className = '';
    export let decorative = false;

    $: src = resolveAvatarSrc(avatar);
</script>

<div class="aspect-square {className}" aria-hidden={decorative ? 'true' : undefined}>
    <img {src} alt={decorative ? '' : `Avatar ${avatar}`} class="w-full h-full object-contain" draggable="false" decoding="sync" loading="eager" width="64" height="64" />
</div>