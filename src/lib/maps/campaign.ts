import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { CampaignBusiness } from '#lib/content/campaign-progress.ts';

export interface CampaignMap {
  reset: () => void;
  setBusinesses: (businesses: CampaignBusiness[]) => void;
  focusBusiness: (id: string) => void;
  reloadTiles: () => void;
  destroy: () => void;
}

const countryBounds: L.LatLngBoundsExpression = [
  [10.02, -61.96],
  [11.39, -60.45]
];

function createBaseMap(container: HTMLElement, onTileError: () => void) {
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

  function reset() {
    map.closePopup();
    map.fitBounds(countryBounds, { padding: [24, 0], animate: false });
  }

  reset();
  const resize = new ResizeObserver(() => map.invalidateSize({ pan: false }));
  resize.observe(container);

  return {
    map,
    reset,
    reloadTiles: () => tiles.redraw(),
    destroy() {
      resize.disconnect();
      map.remove();
    }
  };
}

export function createCampaignMap(
  container: HTMLElement,
  onTileError: () => void,
  onBusinessSelect: (id: string) => void
): CampaignMap {
  const base = createBaseMap(container, onTileError);
  const { map } = base;
  const markers = new Map<string, L.Marker>();

  function setBusinesses(businesses: CampaignBusiness[]) {
    for (const marker of markers.values()) {
      marker.remove();
    }
    markers.clear();

    for (const business of businesses) {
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
      location.textContent = business.exact
        ? business.village
        : `${business.village} (approximate location)`;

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
  }

  return {
    ...base,
    setBusinesses,
    focusBusiness(id) {
      const marker = markers.get(id);
      if (!marker) {
        return;
      }

      map.setView(marker.getLatLng(), 12, { animate: false });
      marker.openPopup();
      marker.getElement()?.focus();
    }
  };
}

export function createLocationPicker(
  container: HTMLElement,
  onSelect: (latitude: number, longitude: number) => void,
  onTileError: () => void
) {
  const base = createBaseMap(container, onTileError);
  const { map } = base;
  let marker: L.Marker | undefined;

  map.on('click', (event: L.LeafletMouseEvent) => onSelect(event.latlng.lat, event.latlng.lng));

  return {
    ...base,
    setMarker(latitude: number, longitude: number, zoom = false) {
      if (!marker) {
        marker = L.marker([latitude, longitude], {
          draggable: true,
          alt: 'Selected business location',
          title: 'Selected business location',
          icon: L.divIcon({
            className: 'campaign-location-pin',
            html: '<span aria-hidden="true"></span>',
            iconSize: [24, 32],
            iconAnchor: [12, 30]
          })
        }).addTo(map);
        marker.on('dragend', () => {
          const point = marker!.getLatLng();
          onSelect(point.lat, point.lng);
        });
      }

      marker.setLatLng([latitude, longitude]);
      if (zoom) {
        map.setView([latitude, longitude], 15, { animate: false });
      }
    },
    clear() {
      marker?.remove();
      marker = undefined;
      base.reset();
    },
    pinCentre() {
      const { lat, lng } = map.getCenter();
      onSelect(lat, lng);
    }
  };
}
