<script lang="ts">
  import { onMount } from 'svelte';
  import { fly } from 'svelte/transition';
  import { campaignGoal, campaignSpotsRemaining } from '#lib/content/campaign-progress.ts';

  let element: HTMLSpanElement;
  let displayed = $state(campaignSpotsRemaining);
  let reducedMotion = $state(true);

  onMount(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let observer: IntersectionObserver;
    reducedMotion = motion.matches;

    function finish() {
      cancelAnimationFrame(frame);
      displayed = campaignSpotsRemaining;
    }

    function updateMotion() {
      reducedMotion = motion.matches;
      if (reducedMotion) {
        observer.disconnect();
        finish();
      }
    }

    observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) {
        return;
      }

      observer.disconnect();
      const start = performance.now();

      function countDown(now: number) {
        const progress = Math.min(1, Math.max(0, (now - start - 300) / 900));
        const eased = 1 - (1 - progress) ** 3;
        displayed = Math.round(campaignGoal - (campaignGoal - campaignSpotsRemaining) * eased);

        if (progress < 1) {
          frame = requestAnimationFrame(countDown);
        }
      }

      frame = requestAnimationFrame(countDown);
    });

    if (!reducedMotion) {
      displayed = campaignGoal;
      observer.observe(element);
    }

    motion.addEventListener('change', updateMotion);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      motion.removeEventListener('change', updateMotion);
    };
  });
</script>

<span bind:this={element} class="remaining-spots" data-value={displayed}>
  <span class="sr-only">{campaignSpotsRemaining.toLocaleString('en-TT')}</span>
  <span class="digits" aria-hidden="true">
    {#key displayed}
      <span
        class="number"
        in:fly={{ y: 10, duration: reducedMotion ? 0 : 220 }}
        out:fly={{ y: -10, duration: reducedMotion ? 0 : 220 }}
        >{displayed.toLocaleString('en-TT')}</span
      >
    {/key}
  </span>
</span>

<style>
  .remaining-spots,
  .digits {
    display: inline-grid;
  }

  .digits {
    min-width: 5ch;
    font-variant-numeric: tabular-nums;
  }

  .number {
    grid-area: 1 / 1;
  }
</style>
