<script lang="ts">
  import { onMount } from 'svelte';
  import { isLocalLocation, type BusinessLocation } from '#lib/maps/location.ts';
  import type { createLocationPicker } from '#lib/maps/campaign.ts';

  let {
    location = $bindable(null),
    error = '',
    onChange
  }: {
    location: BusinessLocation | null;
    error?: string;
    onChange: () => void;
  } = $props();

  let container: HTMLDivElement;
  let picker = $state<ReturnType<typeof createLocationPicker>>();
  let loading = $state(true);
  let locating = $state(false);
  let message = $state('');
  let tilesFailed = $state(false);
  let latitude = $state<number | undefined>();
  let longitude = $state<number | undefined>();
  let disposed = false;
  let locationRequest = 0;

  onMount(() => {
    void load();
    return () => {
      disposed = true;
      picker?.destroy();
    };
  });

  async function load() {
    loading = true;
    try {
      const { createLocationPicker } = await import('#lib/maps/campaign.ts');
      if (!disposed) {
        picker = createLocationPicker(
          container,
          (lat, lng) => select(lat, lng),
          () => (tilesFailed = true)
        );
        if (location) {
          latitude = location.latitude;
          longitude = location.longitude;
          picker.setMarker(latitude, longitude, true);
          message = 'Location selected.';
        }
      }
    } catch {
      message =
        'The map could not load. You can still use your device location or enter coordinates.';
    } finally {
      loading = false;
    }
  }

  function select(lat: number, lng: number, zoom = false) {
    locationRequest++;
    locating = false;
    if (!isLocalLocation(lat, lng)) {
      message = location
        ? 'Choose a point in Trinidad and Tobago. Your previous location is still selected.'
        : 'Choose a point on land in Trinidad and Tobago.';
      if (location) {
        picker?.setMarker(location.latitude, location.longitude);
      }
      return;
    }

    location = { latitude: lat, longitude: lng };
    latitude = lat;
    longitude = lng;
    picker?.setMarker(lat, lng, zoom);
    message = 'Location selected.';
    onChange();
  }

  function reset() {
    locationRequest++;
    location = null;
    latitude = undefined;
    longitude = undefined;
    locating = false;
    picker?.clear();
    message = 'Location cleared.';
    onChange();
  }

  function locate() {
    if (!navigator.geolocation) {
      message = 'Device location is unavailable. Choose a point on the map or enter coordinates.';
      return;
    }

    locating = true;
    const request = ++locationRequest;
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (!disposed && request === locationRequest) {
          select(coords.latitude, coords.longitude, true);
        }
      },
      () => {
        if (!disposed && request === locationRequest) {
          locating = false;
          message =
            'We could not get your location. Choose a point on the map or enter coordinates.';
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function enterCoordinates() {
    if (latitude === undefined || longitude === undefined) {
      message = 'Enter a latitude and longitude.';
      return;
    }

    select(latitude, longitude, true);
  }
</script>

<div
  id="coordinates"
  tabindex="-1"
  role="group"
  aria-labelledby="location-title"
  aria-describedby="location-hint"
>
  <h3 id="location-title">Pin your business location</h3>
  <p id="location-hint">
    Click or tap the map to place a pin. Drag it to refine the location, or pan with the arrow keys
    and pin the centre.
  </p>
  <div class="map-frame">
    <div bind:this={container} class="map" role="region" aria-label="Business location map"></div>
    {#if loading}<p class="map-message" role="status">Loading map…</p>{/if}
  </div>
  {#if tilesFailed}
    <p role="status">
      Some map tiles could not load.
      <button
        type="button"
        class="campaign-link"
        onclick={() => {
          tilesFailed = false;
          picker?.reloadTiles();
        }}>Retry tiles</button
      >
    </p>
  {:else if !picker && !loading}
    <button type="button" class="campaign-link" onclick={load}>Retry map</button>
  {/if}
  <div class="controls">
    <button type="button" class="campaign-button secondary" onclick={locate} disabled={locating}>
      {locating ? 'Getting location…' : 'Use my location'}
    </button>
    {#if picker}
      <button type="button" class="campaign-button secondary" onclick={() => picker?.pinCentre()}>
        Pin map centre
      </button>
    {/if}
    {#if location}
      <button type="button" class="campaign-link" onclick={reset}>Clear location</button>
    {/if}
  </div>
  <details>
    <summary>Enter coordinates manually</summary>
    <div class="controls">
      <label>Latitude <input type="number" step="any" bind:value={latitude} /></label>
      <label>Longitude <input type="number" step="any" bind:value={longitude} /></label>
      <button type="button" class="campaign-button secondary" onclick={enterCoordinates}
        >Set location</button
      >
    </div>
  </details>
  <p role="status">{message}</p>
  {#if error}<p class="location-error" role="alert">{error}</p>{/if}
</div>

<style>
  p {
    margin: 0.3rem 0;
    font-size: var(--campaign-small);
  }

  .map-frame {
    position: relative;
    isolation: isolate;
    overflow: hidden;
    border: var(--campaign-border);
    border-radius: var(--campaign-radius);
  }

  .map {
    height: clamp(15rem, 35vw, 21rem);
    background: #243e34;
  }

  .map-frame :global(.campaign-map-tiles) {
    filter: saturate(0.68);
  }

  .map-frame :global(.campaign-location-pin span) {
    display: block;
    transform: rotate(-45deg);
    width: 23px;
    height: 23px;
    border: 3px solid #163822;
    border-radius: 50% 50% 50% 0;
    background: #e9ba58;
  }

  .map-message {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    color: white;
  }

  .controls {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: 0.6rem;
    margin-block: 0.65rem;
  }

  summary {
    width: fit-content;
    cursor: pointer;
    font-size: var(--campaign-small);
  }

  label {
    display: grid;
    max-width: 10rem;
    font-size: var(--campaign-small);
  }

  input {
    width: 100%;
    min-height: 44px;
    padding: 0.35rem;
    border: 1px solid var(--campaign-input-border);
    border-radius: var(--campaign-radius-small);
    background: var(--paper);
  }

  .location-error {
    color: var(--campaign-red);
    font-weight: 750;
  }
</style>
