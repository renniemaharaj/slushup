import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { campaignBusinesses } from '#lib/content/campaign-progress.ts';

export interface CampaignMap {
  reset: () => void;
  focusBusiness: (id: string) => void;
  reloadTiles: () => void;
  destroy: () => void;
}

const countryBounds: L.LatLngBoundsExpression = [
  [10.02, -61.96],
  [11.39, -60.45]
];

export function createCampaignMap(
  container: HTMLElement,
  onTileError: () => void,
  onBusinessSelect: (id: string) => void
): CampaignMap {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const map = L.map(container, {
    scrollWheelZoom: false,
    minZoom: 7,
    maxZoom: 16,
    zoomSnap: 1,
    zoomAnimation: !reducedMotion,
    fadeAnimation: !reducedMotion,
    markerZoomAnimation: !reducedMotion,
    maxBounds: [
      [9.6, -62.5],
      [11.9, -59.9]
    ],
    maxBoundsViscosity: 0.8
  });

  const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
    maxZoom: 19,
    className: 'campaign-map-tiles'
  });
  tiles.on('tileerror', onTileError);
  tiles.addTo(map);

  const markers = new Map<string, L.Marker>();

  for (const business of campaignBusinesses) {
    const icon = L.divIcon({
      className: 'campaign-light',
      html: '<span class="light-halo" aria-hidden="true"></span><span class="light-core" aria-hidden="true"></span>',
      iconSize: [64, 64],
      iconAnchor: [32, 32],
      popupAnchor: [0, -15]
    });
    const marker = L.marker([business.latitude, business.longitude], {
      icon,
      title: `${business.name}, ${business.village}`,
      alt: `${business.name}, ${business.village}`,
      keyboard: true
    });

    const popup = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = business.name;

    const location = document.createElement('p');
    location.textContent = `${business.village} (approximate location)`;

    const link = document.createElement('a');
    link.href = business.website;
    link.textContent = 'Visit website';
    popup.append(title, location, link);

    marker.bindPopup(popup, { minWidth: 180 });
    marker.on('popupopen', () => onBusinessSelect(business.id));
    marker.on('popupclose', () => onBusinessSelect(''));
    marker.addTo(map);
    markers.set(business.id, marker);
  }

  function reset() {
    map.closePopup();
    map.fitBounds(countryBounds, { padding: [24, 0], animate: false });
  }

  reset();
  const resize = new ResizeObserver(() => map.invalidateSize({ pan: false }));
  resize.observe(container);

  return {
    reset,
    focusBusiness(id) {
      const marker = markers.get(id);
      if (!marker) {
        return;
      }

      map.setView(marker.getLatLng(), 12, { animate: false });
      marker.openPopup();
      marker.getElement()?.focus();
    },
    reloadTiles() {
      tiles.redraw();
    },
    destroy() {
      resize.disconnect();
      map.remove();
    }
  };
}
