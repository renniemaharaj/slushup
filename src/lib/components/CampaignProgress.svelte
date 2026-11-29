<script lang="ts">
  import { onMount } from 'svelte';
  import { ArrowUpRight, MapPin, RotateCcw } from '@lucide/svelte';
  import {
    campaignBusinesses,
    campaignGoal,
    campaignSpotsRemaining,
    campaignSpotsTaken
  } from '#lib/content/campaign-progress.ts';
  import type { CampaignMap } from '#lib/maps/campaign.ts';

  let { standalone = false }: { standalone?: boolean } = $props();
  const heading = $derived(standalone ? 'h2' : 'h3');
  const businessHeading = $derived(standalone ? 'h3' : 'h4');

  let mapContainer: HTMLDivElement;
  let controller = $state<CampaignMap>();
  let status = $state<'waiting' | 'loading' | 'ready' | 'error'>('waiting');
  let tileError = $state(false);
  let retry = () => {};

  const percentage = (campaignSpotsTaken / campaignGoal) * 100;

  onMount(() => {
    let disposed = false;
    let loading = false;

    async function loadMap() {
      if (loading || controller || disposed) {
        return;
      }

      loading = true;
      status = 'loading';

      try {
        const { createCampaignMap } = await import('#lib/maps/campaign.ts');
        if (disposed) {
          return;
        }

        controller = createCampaignMap(mapContainer, () => (tileError = true));
        status = 'ready';
      } catch {
        if (!disposed) {
          status = 'error';
        }
      } finally {
        loading = false;
      }
    }

    retry = () => {
      tileError = false;
      if (controller) {
        controller.reloadTiles();
      } else {
        void loadMap();
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          void loadMap();
        }
      },
      { rootMargin: '150px' }
    );
    observer.observe(mapContainer);

    return () => {
      disposed = true;
      observer.disconnect();
      controller?.destroy();
    };
  });
</script>

<section class="campaign-progress" aria-labelledby="progress-title">
  <div class="progress-heading">
    <div>
      <p class="eyebrow">Watch the lights come on</p>
      <svelte:element this={heading} id="progress-title">One business at a time.</svelte:element>
      <p>Each light is a business with a website. This is where we’ve started.</p>
    </div>
    <div class="progress-count">
      <p>
        <strong>{campaignSpotsTaken}</strong> of {campaignGoal.toLocaleString('en-TT')} spots taken
      </p>
      <label for="campaign-progress">
        {campaignSpotsRemaining.toLocaleString('en-TT')} remaining · {percentage.toFixed(1)}%
        complete
      </label>
      <progress id="campaign-progress" value={campaignSpotsTaken} max={campaignGoal}>
        {campaignSpotsTaken} of {campaignGoal} spots taken
      </progress>
    </div>
  </div>

  <div class="map-frame">
    <div
      bind:this={mapContainer}
      class="progress-map"
      role="region"
      aria-label="Interactive map of businesses in Trinidad and Tobago"
      aria-describedby="map-instructions"
      data-map-status={status}
    ></div>
    {#if status !== 'ready'}
      <div class="map-placeholder">
        <MapPin size={28} aria-hidden="true" />
        {#if status === 'error'}
          <p>The map couldn’t load. The businesses are listed below.</p>
          <button onclick={() => retry()}>Try the map again</button>
        {:else}
          <p>The lights start in La Brea Village.</p>
          <noscript><p>Enable JavaScript to explore the interactive map.</p></noscript>
        {/if}
      </div>
    {/if}
    <div class="map-key"><span aria-hidden="true"></span> A business online</div>
    {#if controller}
      <button class="reset-map" onclick={() => controller?.reset()}>
        <RotateCcw size={14} aria-hidden="true" /> Show T&amp;T
      </button>
    {/if}
  </div>

  <div class="map-notes">
    <p id="map-instructions">
      Drag to explore. Use + and − to zoom. Locations show village centres.
    </p>
    <a href="https://www.openstreetmap.org/#map=9/10.73/-61.21">View on OpenStreetMap</a>
  </div>
  {#if tileError}
    <p class="map-error" role="status">
      Some map tiles couldn’t load. You can still browse the businesses below.
      <button onclick={() => retry()}>Retry map tiles</button>
    </p>
  {/if}

  <ul class="businesses" aria-label="Businesses online">
    {#each campaignBusinesses as business}
      <li>
        <div class="business-location">
          <span class="business-light" aria-hidden="true"></span>
          <div>
            <svelte:element this={businessHeading} class="business-name"
              >{business.name}</svelte:element
            >
            <p>{business.village}</p>
          </div>
        </div>
        <p class="business-description">{business.description}</p>
        <div class="business-actions">
          {#if controller}
            <button onclick={() => controller?.focusBusiness(business.id)}>
              Show on map <MapPin size={15} aria-hidden="true" />
            </button>
          {/if}
          <a href={business.website}>
            Visit website <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>
      </li>
    {/each}
  </ul>
</section>

<style>
  .campaign-progress {
    margin-bottom: 3rem;
  }

  .progress-heading {
    display: flex;
    justify-content: space-between;
    align-items: end;
    gap: 2rem;
    margin-bottom: 1.5rem;
  }

  .eyebrow {
    margin-bottom: 0.5rem;
    color: #a02f27;
  }

  #progress-title {
    margin-bottom: 0.6rem;
    font-size: clamp(1.7rem, 3vw, 2.5rem);
    font-weight: 500;
    line-height: 1.3;
    letter-spacing: -0.03em;
  }

  .progress-heading > div > p:not(.eyebrow) {
    color: var(--muted);
    font-size: var(--text-small);
  }

  .progress-count {
    flex: 0 1 420px;
    width: 100%;
    padding: 1.1rem 1.4rem;
    border: 1px solid #cec7bb;
    border-radius: 0.7rem;
    background: var(--paper);
  }

  .progress-count strong {
    color: #a02f27;
    font-size: 3rem;
    line-height: 1;
    font-weight: 500;
  }

  .progress-count label {
    display: block;
    margin-top: 0.5rem;
    color: var(--muted);
    font-size: 0.8rem;
  }

  progress {
    display: block;
    width: 100%;
    height: 16px;
    margin-top: 1rem;
    border: 0;
    border-radius: 999px;
    background: #cec7bb;
    accent-color: #a02f27;
  }

  progress::-webkit-progress-bar {
    border-radius: 999px;
    background: #cec7bb;
  }

  progress::-webkit-progress-value {
    border-radius: 999px;
    background: #a02f27;
  }

  progress::-moz-progress-bar {
    border-radius: 999px;
    background: #a02f27;
  }

  .map-frame {
    position: relative;
    isolation: isolate;
    overflow: hidden;
    border: 1px solid #394644;
    border-radius: 0.6rem;
    color: #f3f1e9;
    background: #151e20;
  }

  .progress-map {
    height: clamp(380px, 42vw, 520px);
    background: #151e20;
    font-family: inherit;
  }

  .map-placeholder {
    position: absolute;
    inset: 0;
    z-index: 500;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1rem;
    padding: 2rem;
    background: #151e20;
    text-align: center;
  }

  .map-placeholder p {
    max-width: 300px;
  }

  .map-placeholder :global(svg) {
    color: #ffcf81;
  }

  .map-key,
  .reset-map {
    position: absolute;
    z-index: 500;
    display: flex;
    align-items: center;
    gap: 0.6rem;
    min-height: 44px;
    padding: 0.7rem 0.9rem;
    border: 1px solid #6d7775;
    border-radius: 0.3rem;
    background: #151e20;
    color: #f3f1e9;
    font: inherit;
    font-size: 0.75rem;
  }

  .map-key {
    left: 1rem;
    bottom: 2.5rem;
    pointer-events: none;
  }

  .map-key span,
  .business-light {
    width: 8px;
    height: 8px;
    flex-shrink: 0;
    border-radius: 50%;
    background: #ffd185;
    box-shadow: 0 0 12px #ffb84f;
  }

  .reset-map {
    top: 0.8rem;
    right: 0.8rem;
  }

  .map-notes {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0.4rem 1rem;
    margin-top: 0.8rem;
    color: var(--muted);
    font-size: 0.75rem;
  }

  .map-notes a,
  .map-error button {
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .map-error {
    margin-top: 0.7rem;
    color: var(--muted);
    font-size: var(--text-small);
  }

  .map-error button,
  .map-placeholder button {
    min-height: 44px;
    padding: 0;
    border: 0;
    color: inherit;
    background: transparent;
  }

  .businesses {
    padding: 0;
    margin: 1.5rem 0 0;
    list-style: none;
  }

  .businesses li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 1rem 2.5rem;
    padding-block: 1.2rem;
    border-block: 1px solid #cec7bb;
  }

  .business-location,
  .business-actions,
  .business-actions a,
  .business-actions button {
    display: flex;
    align-items: center;
    gap: 0.8rem;
  }

  .business-name {
    margin: 0 0 0.2rem;
    font-size: 1rem;
    line-height: inherit;
    letter-spacing: inherit;
  }

  .business-location p,
  .business-description {
    color: var(--muted);
    font-size: 0.8rem;
  }

  .business-actions {
    flex-wrap: wrap;
    margin-left: auto;
    gap: 0.5rem 1.5rem;
  }

  .business-actions a,
  .business-actions button {
    min-height: 44px;
    padding: 0;
    border: 0;
    color: var(--ink);
    background: transparent;
    font-size: 0.8rem;
    font-weight: 600;
  }

  .map-frame :global(:focus-visible) {
    outline-color: #ffcf81;
  }

  .map-frame :global(.campaign-map-tiles) {
    filter: grayscale(1) invert(1) brightness(0.8) contrast(0.85);
  }

  .map-frame :global(.campaign-light) {
    display: grid;
    place-items: center;
    border: 0;
    background: transparent;
  }

  .map-frame :global(.light-halo) {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: radial-gradient(circle, #ffca7466 0%, #ffb84f26 30%, transparent 70%);
    pointer-events: none;
  }

  .map-frame :global(.light-core) {
    position: relative;
    width: 10px;
    height: 10px;
    border: 2px solid #fff7db;
    border-radius: 50%;
    background: #ffbf59;
    box-shadow:
      0 0 10px #ffb84f,
      0 0 24px #ffb84f80;
  }

  .map-frame :global(.leaflet-control-zoom a) {
    width: 44px;
    height: 44px;
    line-height: 44px;
    color: #f3f1e9;
    background: #151e20;
    border-color: #6d7775;
  }

  .map-frame :global(.leaflet-control-attribution) {
    color: #f3f1e9;
    background: #151e20;
  }

  .map-frame :global(.leaflet-control-attribution a) {
    color: #f3f1e9;
    text-decoration: underline;
  }

  .map-frame :global(.leaflet-popup-content-wrapper),
  .map-frame :global(.leaflet-popup-tip) {
    color: #f3f1e9;
    background: #23302f;
  }

  .map-frame :global(.leaflet-popup-content) {
    font-family: 'Manrope', sans-serif;
    font-size: 0.8rem;
    line-height: 1.7;
  }

  .map-frame :global(.leaflet-popup-content p) {
    margin-block: 0.4rem;
  }

  .map-frame :global(.leaflet-popup-content a) {
    color: #ffcf81;
    text-decoration: underline;
  }

  .map-frame :global(.leaflet-popup-close-button) {
    width: 32px;
    height: 32px;
    color: #f3f1e9;
  }

  @media (max-width: 700px) {
    .progress-heading {
      flex-direction: column;
      align-items: stretch;
    }

    .progress-count {
      flex-basis: auto;
    }

    .business-actions {
      width: 100%;
      margin-left: 0;
    }
  }
</style>
