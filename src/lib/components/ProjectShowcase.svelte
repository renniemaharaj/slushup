<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import { fly } from 'svelte/transition';
  import { ArrowLeft, ArrowRight, ArrowUpRight } from '@lucide/svelte';
  import type { ProjectMedia } from '#lib/content/projects.ts';

  let {
    images,
    mapCredit = false,
    preview
  }: { images: ProjectMedia[]; mapCredit?: boolean; preview?: Snippet<[ProjectMedia]> } = $props();

  let interactive = $state(false);
  let scrolling = $state(false);
  let activeIndex = $state(0);
  let steps: HTMLOListElement | undefined = $state();
  const image = $derived(images[activeIndex]);

  function activationLine() {
    return Math.min(window.innerHeight * 0.34, 240);
  }

  function selectStep(index: number) {
    activeIndex = index;

    const step = steps?.children[index];
    if (scrolling && step) {
      window.scrollBy({
        top: step.getBoundingClientRect().top - activationLine() + 32,
        behavior: 'instant'
      });
    }
  }

  onMount(() => {
    const desktop = window.matchMedia('(min-width: 880px) and (min-height: 660px)');
    let frame = 0;

    function updateStep() {
      frame = 0;
      if (!scrolling || !steps) {
        return;
      }

      const line = activationLine();
      let index = steps.children.length - 1;
      while (index > 0 && steps.children[index].getBoundingClientRect().top > line) {
        index -= 1;
      }
      activeIndex = index;
    }

    function scheduleUpdate() {
      if (scrolling && !frame) {
        frame = window.requestAnimationFrame(updateStep);
      }
    }

    function updateLayout() {
      scrolling = desktop.matches && images.length > 1;
      scheduleUpdate();
    }

    interactive = true;
    updateLayout();
    desktop.addEventListener('change', updateLayout);
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);

    return () => {
      desktop.removeEventListener('change', updateLayout);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      window.cancelAnimationFrame(frame);
    };
  });
</script>

<section id="screenshots" class="showcase" aria-labelledby="screenshots-heading">
  <h2 id="screenshots-heading">Explore the interface</h2>
  <div class="showcase-layout" class:scrolling>
    <div class="stage">
      {#snippet frame()}
        <div class="stage-surround" class:phone={image.height > image.width}>
          <div class="frame">
            <div class="frame-bar" aria-hidden="true"><span></span><span></span><span></span></div>
            {#if preview}
              {@render preview(image)}
            {:else}
              <div class="image-stage" class:portrait={image.height > image.width}>
                {#key image.src}
                  <img
                    src={image.src}
                    srcset={`${image.thumbnail} ${image.width / 2}w, ${image.src} ${image.width}w`}
                    sizes="(min-width: 880px) 60vw, 90vw"
                    alt={image.alt}
                    width={image.width}
                    height={image.height}
                    decoding="async"
                    transition:fly={{
                      y: 8,
                      duration: prefersReducedMotion.current ? 0 : 260
                    }}
                  />
                {/key}
              </div>
            {/if}
          </div>
        </div>
      {/snippet}
      {#snippet fullSize()}
        <span class="full-size">
          Open full-size image <ArrowUpRight size={16} aria-hidden="true" />
        </span>
      {/snippet}
      {#if preview}{@render frame()}{/if}
      <a
        class="stage-link"
        href={image.src}
        aria-label={`Open full-size screenshot of ${image.label}`}
        data-sveltekit-reload
      >
        {#if !preview}{@render frame()}{/if}
        {@render fullSize()}
      </a>
      {#if !scrolling}
        <div
          class="image-description"
          aria-live={interactive ? 'polite' : undefined}
          aria-atomic="true"
        >
          <h3>{image.label}</h3>
          <p>{image.caption}</p>
        </div>
      {/if}
      {#if interactive && !scrolling && images.length > 1}
        <div class="image-controls" role="group" aria-label="Browse screenshots">
          <button
            type="button"
            aria-label="Previous screenshot"
            disabled={activeIndex === 0}
            onclick={() => selectStep(activeIndex - 1)}
          >
            <ArrowLeft size={18} aria-hidden="true" />
          </button>
          <span>{activeIndex + 1} / {images.length}</span>
          <button
            type="button"
            aria-label="Next screenshot"
            disabled={activeIndex === images.length - 1}
            onclick={() => selectStep(activeIndex + 1)}
          >
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      {/if}
      {#if mapCredit}
        <a class="map-credit" href="https://www.openstreetmap.org/copyright">
          © OpenStreetMap contributors
        </a>
      {/if}
    </div>
    {#if scrolling}
      <ol class="steps" aria-label="Interface screenshots" bind:this={steps}>
        {#each images as step, index (step.src)}
          <li class:active={activeIndex === index}>
            <button
              class="step-button"
              type="button"
              aria-current={activeIndex === index ? 'step' : undefined}
              onclick={() => selectStep(index)}
            >
              <span class="step-number" aria-hidden="true"
                >{String(index + 1).padStart(2, '0')}</span
              >
              {step.label}
            </button>
            <p>{step.caption}</p>
          </li>
        {/each}
      </ol>
    {:else if !interactive && images.length > 1}
      <details class="screenshot-links">
        <summary>All screenshots</summary>
        <ol>
          {#each images as screenshot (screenshot.src)}
            <li>
              <a href={screenshot.src} data-sveltekit-reload>{screenshot.label}</a>
              <p>{screenshot.caption}</p>
            </li>
          {/each}
        </ol>
      </details>
    {/if}
  </div>
</section>

<style>
  .showcase {
    --stage-height: clamp(16rem, 51svh, 34rem);
    margin-top: clamp(2rem, 4vw, 3.5rem);
    scroll-margin-top: 0.5rem;
  }

  h2 {
    margin-bottom: clamp(1rem, 2vw, 1.7rem);
    font-size: clamp(1.8rem, 3.3vw, 2.8rem);
    color: var(--forest);
  }

  .showcase-layout {
    display: grid;
    gap: clamp(1.5rem, 3.3vw, 3.2rem);
  }

  .scrolling {
    grid-template-columns: minmax(0, 1.72fr) minmax(0, 1fr);
  }

  .stage {
    min-width: 0;
    align-self: start;
  }

  .scrolling .stage {
    position: sticky;
    top: 7.35rem;
  }

  .stage-link {
    display: block;
    border-radius: var(--radius);
  }

  .stage-surround {
    padding: clamp(0.6rem, 1.6vw, 1.5rem);
    background: #dfe8d9;
    border: 1px solid #d7e1d2;
    border-radius: var(--radius);
  }

  .frame {
    overflow: hidden;
    border: 1px solid #303b37;
    border-radius: clamp(0.5rem, 1vw, 0.85rem);
    background: #151b1a;
    box-shadow: 0 12px 26px #0b241c24;
  }

  .phone .frame {
    width: min(100%, calc(var(--stage-height) * 0.45 + 0.75rem));
    margin-inline: auto;
    padding: 0.35rem;
    border-radius: 1.1rem;
    background: #172020;
  }

  .phone .frame-bar {
    display: none;
  }

  .frame-bar {
    display: flex;
    align-items: center;
    gap: 5px;
    height: 26px;
    padding-inline: 0.75rem;
    background: #252e2d;
  }

  .frame-bar span {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #8eaba0;
  }

  .image-stage {
    position: relative;
    overflow: hidden;
    aspect-ratio: 4 / 3;
    max-height: var(--stage-height);
  }

  .image-stage.portrait {
    aspect-ratio: 9 / 20;
    border-radius: 0.75rem;
  }

  .scrolling .image-stage {
    height: var(--stage-height);
    aspect-ratio: auto;
  }

  .image-stage img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .image-description {
    margin-top: 1rem;
  }

  .image-description h3 {
    margin-bottom: 0.35rem;
    color: var(--forest);
  }

  .image-description p,
  .steps p,
  .screenshot-links p {
    color: var(--muted);
    font-size: var(--text-small);
    line-height: 1.55;
  }

  .full-size,
  .map-credit,
  .screenshot-links a {
    color: var(--green-dark);
    text-decoration: underline;
    text-underline-offset: 4px;
  }

  .full-size {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    min-height: 44px;
    margin-top: 0.3rem;
    font-size: var(--text-small);
    font-weight: 700;
  }

  .map-credit {
    font-size: 0.75rem;
  }

  .image-controls {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.55rem;
    margin-top: 0.65rem;
    color: var(--forest);
    font-size: 0.8rem;
    font-variant-numeric: tabular-nums;
  }

  .image-controls button {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    padding: 0;
    color: var(--forest);
    background: var(--paper);
    border: 1px solid var(--line);
    border-radius: 50%;
  }

  .image-controls button:hover:not(:disabled) {
    border-color: var(--green);
    background: #e6eddf;
  }

  .image-controls button:disabled {
    opacity: 0.45;
  }

  .steps {
    margin: 0;
    padding: 0 0 calc(var(--stage-height) - 3.5rem);
    list-style: none;
  }

  .steps li {
    min-height: clamp(7.25rem, 16svh, 9.5rem);
    padding: 0.65rem 0.75rem 1.25rem 1rem;
    border-inline-start: 2px solid #dbe3d7;
  }

  .steps li.active {
    border-inline-start-color: var(--green);
    background: #ebf0e6;
    border-radius: 0 0.75rem 0.75rem 0;
  }

  .step-button {
    display: flex;
    align-items: baseline;
    gap: 0.65rem;
    width: 100%;
    min-height: 44px;
    padding: 0.4rem 0;
    color: var(--forest);
    background: transparent;
    border: 0;
    text-align: start;
    font-size: clamp(1rem, 1.5vw, 1.25rem);
    font-weight: 750;
    line-height: 1.25;
  }

  .step-button:hover {
    color: var(--green);
  }

  .step-number {
    color: var(--green-dark);
    font-size: 0.77rem;
    font-variant-numeric: tabular-nums;
  }

  .screenshot-links summary {
    padding-block: 0.6rem;
    cursor: pointer;
    font-size: var(--text-small);
    font-weight: 700;
  }

  .screenshot-links li + li {
    margin-top: 0.65rem;
  }
</style>
