import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export const DHAKA = [23.7925, 90.4];

// Follows the OpenStreetMap tile usage policy: the standard URL, visible
// attribution, normal browser caching and no bulk or background downloads.
export function createMap(element, center = DHAKA, zoom = 12) {
  const map = L.map(element, { center, zoom, minZoom: 7, maxBounds: [[19.5, 86.5], [28, 94.5]] });
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
  }).addTo(map);
  return map;
}

export const pin = (text, active = false) =>
  L.divIcon({ className: 'pin-wrap', iconSize: [0, 0], html: `<span class="pin${active ? ' active' : ''}">${text}</span>` });
