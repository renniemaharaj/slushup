<script lang="ts">
  import { onMount } from 'svelte';
  import { ArrowUpRight, MapPin, RotateCcw } from '@lucide/svelte';
  import {
    campaignBusinesses,
    campaignGoal,
    campaignSpotsTaken
  } from '#lib/content/campaign-progress.ts';
  import ProgrammeCapacity from './ProgrammeCapacity.svelte';
  import { fetchProgramme } from '#lib/application/intake.ts';
  import type { ProgrammeCapacity as Capacity } from '#lib/application/programme.ts';
  import type { CampaignMap } from '#lib/maps/campaign.ts';

  let {
    standalone = false,
    onProgramme
  }: {
    standalone?: boolean;
    onProgramme?: (result?: { programme: Capacity; announcement: string }) => void;
  } = $props();
  const heading = $derived(standalone ? 'h2' : 'h3');
  const businessHeading = $derived(standalone ? 'h3' : 'h4');

  let mapContainer: HTMLDivElement;
  let controller = $state<CampaignMap>();
  let status = $state<'waiting' | 'loading' | 'ready' | 'error'>('waiting');
  let tileError = $state(false);
  let retry = () => {};
  let selectedBusiness = $state('');
  let search = $state('');
  let directoryPage = $state(0);
  let businesses = $state(campaignBusinesses);
  let programme = $state<Capacity>();
  let programmeUnavailable = $state(false);
  const completed = $derived(programme?.completed ?? campaignSpotsTaken);
  const goal = $derived(programme?.capacity ?? campaignGoal);
  const untilGoal = $derived(goal - completed);
  const pageSize = 10;
  const matches = $derived(
    businesses.filter((business) =>
      `${business.name} ${business.village} ${business.description}`
        .toLocaleLowerCase('en-TT')
        .includes(search.trim().toLocaleLowerCase('en-TT'))
    )
  );
  const visibleBusinesses = $derived(
    standalone ? matches.slice(directoryPage * pageSize, (directoryPage + 1) * pageSize) : matches
  );

  const percentage = $derived((completed / goal) * 100);

  $effect(() => {
    controller?.setBusinesses(businesses);
  });

  onMount(() => {
    let disposed = false;
    let loading = false;
    const abort = new AbortController();

    void fetchProgramme(AbortSignal.any([abort.signal, AbortSignal.timeout(8000)]))
      .then((result) => {
        if (!disposed) {
          programme = result.programme;
          businesses = [...campaignBusinesses, ...result.businesses];
          onProgramme?.(result);
        }
      })
      .catch(() => {
        if (!disposed) {
          programmeUnavailable = true;
          onProgramme?.();
        }
      });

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

        controller = createCampaignMap(
          mapContainer,
          () => (tileError = true),
          (id) => (selectedBusiness = id)
        );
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
      abort.abort();
      observer.disconnect();
      controller?.destroy();
    };
  });
</script>

<section class="campaign-progress" class:standalone aria-labelledby="progress-title">
  <div class="progress-heading">
    <div>
      <p class="eyebrow">Watch the lights come on</p>
      <svelte:element this={heading} id="progress-title">One business at a time.</svelte:element>
      <p>Each light marks a local business with a website.</p>
    </div>
    <div class="progress-count">
      {#if standalone}
        <label for="campaign-progress">
          <strong>{completed.toLocaleString('en-TT')}</strong>
          {completed === 1 ? 'business' : 'businesses'} online
        </label>
        <p class="progress-goal">Programme goal: {goal.toLocaleString('en-TT')} websites</p>
      {:else}
        <p>
          <strong>{completed}</strong> of {goal.toLocaleString('en-TT')} websites online
        </p>
        <label for="campaign-progress">
          {untilGoal.toLocaleString('en-TT')} to reach our goal · {percentage.toFixed(1)}% complete
        </label>
      {/if}
      <progress id="campaign-progress" value={completed} max={goal}>
        {completed} of {goal} websites online
      </progress>
    </div>
  </div>

  {#if standalone}
    <div class="capacity-summary">
      <ProgrammeCapacity heading="h3" {programme} unavailable={programmeUnavailable} />
    </div>
  {/if}

  <div class="directory-layout">
    <div class="map-panel">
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
              <p>The map couldn’t load. You can still use the business directory.</p>
              <button onclick={() => retry()}>Try the map again</button>
            {:else}
              <p>Explore the businesses already online.</p>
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
          Drag to explore. Use + and − to zoom. Locations show community centres unless the business
          opted to share its exact location.
        </p>
        <a href="https://www.openstreetmap.org/#map=9/10.73/-61.21">View on OpenStreetMap</a>
      </div>
      {#if tileError}
        <p class="map-error" role="status">
          Some map tiles couldn’t load. You can still use the business directory.
          <button onclick={() => retry()}>Retry map tiles</button>
        </p>
      {/if}
    </div>
    <div class="directory">
      {#if standalone}
        <h3>Business directory</h3>
        {#if businesses.length > pageSize}
          <label for="business-search">Search by business or community</label>
          <input
            id="business-search"
            type="search"
            bind:value={search}
            oninput={() => (directoryPage = 0)}
          />
          <p class="directory-count" role="status">{matches.length} matching businesses</p>
        {/if}
      {/if}
      <ul class="businesses" aria-label="Businesses online">
        {#each visibleBusinesses as business (business.id)}
          <li class:selected={standalone && selectedBusiness === business.id}>
            <div class="business-location">
              <span class="business-light" aria-hidden="true"></span>
              <div>
                <svelte:element this={businessHeading} class="business-name"
                  >{business.name}</svelte:element
                >
                <p>{business.village}</p>
              </div>
            </div>
            {#if business.description}
              <p class="business-description">{business.description}</p>
            {/if}
            <div class="business-actions">
              {#if controller}
                <button
                  aria-pressed={standalone ? selectedBusiness === business.id : undefined}
                  onclick={() => controller?.focusBusiness(business.id)}
                >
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
      {#if standalone && matches.length > pageSize}
        <nav class="directory-pages" aria-label="Business directory pages">
          <button disabled={directoryPage === 0} onclick={() => directoryPage--}>Previous</button>
          <span role="status"
            >Page {directoryPage + 1} of {Math.ceil(matches.length / pageSize)}</span
          >
          <button
            disabled={(directoryPage + 1) * pageSize >= matches.length}
            onclick={() => directoryPage++}>Next</button
          >
        </nav>
      {/if}
    </div>
  </div>
</section>

<style>
  .capacity-summary {
    margin-bottom: 1.5rem;
  }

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

  .standalone {
    margin-bottom: 0;
  }

  .standalone .eyebrow {
    margin-bottom: var(--campaign-space-2);
  }

  .standalone #progress-title {
    margin-bottom: var(--campaign-space-1);
    font-size: var(--campaign-heading);
    letter-spacing: -0.018em;
    line-height: 1.14;
  }

  .standalone .progress-heading {
    gap: var(--campaign-space-3) var(--campaign-space-4);
    margin-bottom: var(--campaign-space-3);
  }

  .standalone .progress-count {
    flex-basis: 17rem;
    align-self: end;
    padding: 0;
    border: 0;
    background: transparent;
  }

  .standalone .progress-count label {
    display: flex;
    align-items: baseline;
    gap: var(--campaign-space-1);
    margin-top: 0;
    color: inherit;
    font-size: var(--campaign-body);
    font-weight: var(--campaign-label-weight);
  }

  .standalone .progress-count strong {
    color: var(--campaign-red);
    font: 500 2rem/1 var(--campaign-display);
  }

  .standalone .progress-count .progress-goal {
    margin-top: var(--campaign-space-1);
    font-size: var(--campaign-meta);
  }

  .standalone progress {
    height: 0.25rem;
    margin-top: var(--campaign-space-2);
    background: var(--campaign-rule);
    accent-color: var(--campaign-red);
  }

  .standalone progress::-webkit-progress-bar {
    background: var(--campaign-rule);
  }

  .standalone progress::-webkit-progress-value {
    min-width: 2px;
    background: var(--campaign-red);
  }

  .standalone progress::-moz-progress-bar {
    background: var(--campaign-red);
  }

  .standalone .directory-layout {
    display: grid;
    grid-template-columns: minmax(0, 2.3fr) minmax(0, 1fr);
    gap: 1.1rem;
    align-items: start;
  }

  .standalone .directory {
    padding: 1rem;
    border-top: 2px solid var(--campaign-olive);
    background: var(--campaign-panel);
  }

  .standalone .directory h3 {
    font-size: 1rem;
  }

  .standalone .businesses {
    margin-top: 0.75rem;
  }

  .standalone .businesses li {
    display: grid;
    gap: 0.6rem;
    padding: 0.8rem;
    border: 0;
    border-top: 1px solid var(--campaign-rule);
  }

  .businesses li.selected {
    background: #e1e5c7;
  }

  .standalone .business-light {
    background: #d39137;
    box-shadow: 0 0 0 3px #e9d5a6;
  }

  .standalone .business-actions {
    gap: 0.25rem 0.85rem;
    margin-left: 0;
  }

  .directory label,
  .directory-count,
  .directory-pages {
    font-size: 0.8rem;
  }

  .directory input {
    width: 100%;
    min-height: 44px;
    margin-top: 0.25rem;
    padding-inline: 0.5rem;
    border: 1px solid #82776d;
    border-radius: 0.35rem;
    color: var(--ink);
    background: var(--paper);
  }

  .directory-pages {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .directory-pages button {
    min-height: 44px;
    border: 0;
    color: var(--forest);
    background: transparent;
    text-decoration: underline;
  }

  .directory-pages button:disabled {
    color: var(--muted);
    text-decoration: none;
  }

  @media (max-width: 800px) {
    .standalone .directory-layout {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @media (max-width: 700px) {
    .progress-heading {
      flex-direction: column;
      align-items: stretch;
    }

    .progress-count,
    .standalone .progress-count {
      flex-basis: auto;
    }

    .standalone .progress-count {
      max-width: 17rem;
      align-self: start;
    }

    .business-actions {
      width: 100%;
      margin-left: 0;
    }
  }
</style>
