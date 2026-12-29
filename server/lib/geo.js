import crypto from 'node:crypto';

const METRES_PER_DEGREE = 111_320;

// Moves a pin 80 to 200 m in a random direction. Stored once, so repeated
// requests cannot be averaged to recover the real position.
export function blurPoint([lng, lat], random = () => crypto.randomInt(0, 1_000_000) / 1_000_000) {
  const distance = 80 + random() * 120;
  const angle = random() * 2 * Math.PI;
  const dLat = (distance * Math.cos(angle)) / METRES_PER_DEGREE;
  const dLng = (distance * Math.sin(angle)) / (METRES_PER_DEGREE * Math.cos((lat * Math.PI) / 180));
  return [Number((lng + dLng).toFixed(6)), Number((lat + dLat).toFixed(6))];
}

// A GeoJSON polygon for a map view. MongoDB draws polygon edges as great
// circles, so long edges are split into short steps to stay on the screen's
// straight latitude lines.
export function boxPolygon({ west, south, east, north }) {
  const steps = Math.max(1, Math.ceil((east - west) / 0.01));
  const lngs = Array.from({ length: steps + 1 }, (_, i) => (i === steps ? east : west + ((east - west) * i) / steps));
  const ring = [
    ...lngs.map((lng) => [lng, south]),
    ...[...lngs].reverse().map((lng) => [lng, north]),
    [west, south],
  ];
  return { type: 'Polygon', coordinates: [ring] };
}
