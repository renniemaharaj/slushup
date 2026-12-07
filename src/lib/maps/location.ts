import boundary from './trinidad-boundary.json' with { type: 'json' };

export type BusinessLocation = { latitude: number; longitude: number };

// geoBoundaries TTO ADM0, OpenStreetMap contributors, Wambacher (ODbL 1.0).
export function isLocalLocation(latitude: unknown, longitude: unknown): boolean {
  if (
    typeof latitude !== 'number' ||
    typeof longitude !== 'number' ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < 9.9 ||
    latitude > 11.4 ||
    longitude < -62 ||
    longitude > -60.4
  ) {
    return false;
  }

  return boundary.some((ring) => {
    let inside = false;
    let previousPoint = ring[ring.length - 1];
    for (const point of ring) {
      const [x, y] = point;
      const [previousX, previousY] = previousPoint;
      const crossesLatitude = y > latitude !== previousY > latitude;
      if (crossesLatitude && longitude < x + ((previousX - x) * (latitude - y)) / (previousY - y)) {
        inside = !inside;
      }
      previousPoint = point;
    }
    return inside;
  });
}
