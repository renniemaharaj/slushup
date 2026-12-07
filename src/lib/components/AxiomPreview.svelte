<script lang="ts">
  import { onMount } from 'svelte';
  import { ChartNoAxesCombined, FunctionSquare, Pause, Play } from '@lucide/svelte';
  import AxiomPreviewPlot from './AxiomPreviewPlot.svelte';

  let { href }: { href: string } = $props();
  const descriptionId = $props.id();

  const openingEquation = 'y = x² − 4x + 3';
  const closingEquation = 'y = −x² + 4x − 1';
  const loopTime = 3800;
  const flapsPerLoop = 2;
  const flapTime = loopTime / flapsPerLoop;
  const halfFlap = flapTime / 2;
  const holdTime = 120;
  const transitionTime = halfFlap - holdTime;

  let canvas: HTMLAnchorElement;
  let elapsed = 0;
  let blend = $state(0);
  let visible = $state(false);
  let tabVisible = $state(false);
  let reducedMotion = $state(true);
  let paused = $state(false);

  onMount(() => {
    const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });

    function syncMotionPreference() {
      reducedMotion = motionPreference.matches;
      if (reducedMotion) {
        elapsed = 0;
        blend = 0;
      }
    }

    function syncTabVisibility() {
      tabVisible = !document.hidden;
    }

    syncMotionPreference();
    syncTabVisibility();
    observer.observe(canvas);
    motionPreference.addEventListener('change', syncMotionPreference);
    document.addEventListener('visibilitychange', syncTabVisibility);

    return () => {
      observer.disconnect();
      motionPreference.removeEventListener('change', syncMotionPreference);
      document.removeEventListener('visibilitychange', syncTabVisibility);
    };
  });

  $effect(() => {
    if (reducedMotion || paused || !visible || !tabVisible) {
      return;
    }

    let frame: number;
    let previousTime: number | undefined;

    function draw(now: number) {
      elapsed = (elapsed + now - (previousTime ?? now)) % loopTime;
      previousTime = now;

      const phase = elapsed % flapTime;
      const progress = Math.max(0, ((phase % halfFlap) - holdTime) / transitionTime);
      const eased = progress * progress * (3 - 2 * progress);
      blend = phase < halfFlap ? eased : 1 - eased;
      frame = requestAnimationFrame(draw);
    }

    frame = requestAnimationFrame(draw);

    return () => cancelAnimationFrame(frame);
  });
</script>

<a
  bind:this={canvas}
  class="canvas"
  {href}
  aria-label="Explore Axiom Math Studio case study"
  aria-describedby={descriptionId}
>
  <span id={descriptionId} class="sr-only">
    An expression linked to its coordinate plane. The parabola animates from y equals x squared
    minus four x plus three to y equals negative x squared plus four x minus one and back.
  </span>

  <div class="workspace" aria-hidden="true">
    <svg class="connection" viewBox="0 0 100 100" preserveAspectRatio="none">
      <path d="M 13 52 V 62 H 39 V 10 H 69 V 16" />
    </svg>

    <div class="expression tile">
      <div class="tile-heading"><FunctionSquare /> Expression</div>
      <span class="equation">{blend < 0.5 ? openingEquation : closingEquation}</span>
    </div>

    <div class="plane tile">
      <div class="tile-heading"><ChartNoAxesCombined /> Coordinate plane</div>
      <AxiomPreviewPlot {blend} />
    </div>
  </div>
</a>

<div class="controls">
  {#if !reducedMotion}
    <button type="button" onclick={() => (paused = !paused)}>
      {#if paused}
        <Play size={14} aria-hidden="true" /> Play animation
      {:else}
        <Pause size={14} aria-hidden="true" /> Pause animation
      {/if}
    </button>
  {/if}
</div>

<style>
  .canvas {
    display: block;
    color: #25223a;
    container-type: inline-size;
  }

  .canvas:focus-visible {
    position: relative;
    z-index: 1;
    outline-offset: -3px;
  }

  .workspace {
    position: relative;
    aspect-ratio: 1.74;
    background: radial-gradient(circle, #dcd7ed 0.8px, transparent 1px) 3px 3px / 15px 15px #f7f6fb;
  }

  .connection {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  .connection path {
    fill: none;
    stroke: #8e75e5;
    stroke-width: 1.5;
    stroke-dasharray: 2 3;
    stroke-linecap: round;
    vector-effect: non-scaling-stroke;
  }

  .tile {
    position: absolute;
    overflow: hidden;
    border: 1px solid #e4def1;
    border-radius: clamp(6px, 1.6cqw, 10px);
    background: white;
    box-shadow: 0 5px 16px #46327513;
  }

  .expression {
    inset: 19% auto 48% 4%;
    display: flex;
    width: 32%;
    flex-direction: column;
    border-color: #ae9af3;
  }

  .equation {
    display: grid;
    flex: 1;
    place-items: center;
    color: #302453;
    font:
      italic 3.55cqw/1 Georgia,
      serif;
    white-space: nowrap;
  }

  .plane {
    inset: 16% 4% auto 42%;
  }

  .tile-heading {
    display: flex;
    align-items: center;
    gap: 0.8cqw;
    padding: 1.25cqw 1.65cqw;
    border-bottom: 1px solid #eeeaf6;
    font-size: clamp(0.55rem, 2.05cqw, 0.75rem);
    font-weight: 750;
    line-height: 1;
    white-space: nowrap;
  }

  .tile-heading :global(svg) {
    width: 2.9cqw;
    height: 2.9cqw;
    flex: none;
    color: #6850d6;
  }

  .controls {
    display: flex;
    min-height: 44px;
    justify-content: flex-end;
    padding-inline: 0.75rem;
    border-top: 1px solid #e7e2f1;
    background: #fff;
  }

  .controls button {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding-inline: 0.5rem;
    border: 0;
    border-radius: 0.375rem;
    background: transparent;
    color: #5140ad;
    font-size: 0.75rem;
    font-weight: 700;
    cursor: pointer;
  }

  .controls button:hover {
    background: #f4effe;
    color: #382787;
  }

  .controls button:focus-visible {
    outline: 2px solid #6250d5;
    outline-offset: -3px;
  }
</style>
