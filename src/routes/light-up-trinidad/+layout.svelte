<script lang="ts">
  import { onMount } from 'svelte';
  import { mountDesktopSmoothScroll } from '#lib/motion/scroll.ts';

  let { children } = $props();

  onMount(mountDesktopSmoothScroll);
</script>

{@render children()}
