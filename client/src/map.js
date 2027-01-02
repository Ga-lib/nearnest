import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export const DHAKA = [23.7925, 90.4];
// The server takes places inside these bounds only.
export const BANGLADESH = L.latLngBounds([20.5, 88], [26.7, 92.7]);

// Follows the OpenStreetMap tile usage policy: the standard URL, visible
// attribution, normal browser caching and no bulk or background downloads.
export function createMap(element, center = DHAKA, zoom = 12) {
  const map = L.map(element, { center, zoom, minZoom: 7, maxBounds: [[19.5, 86.5], [28, 94.5]] });
  map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
  }).addTo(map);
  // The box also changes size without the window: list only, or the status bar.
  const observer = new ResizeObserver(() => map.invalidateSize({ animate: false }));
  observer.observe(element);
  map.on('unload', () => observer.disconnect());
  // Leaflet focuses the map on every tap, but only keyboard users need the ring.
  element.addEventListener('pointerdown', () => { element.dataset.tapped = 'yes'; });
  for (const type of ['keydown', 'blur']) element.addEventListener(type, () => { element.dataset.tapped = 'no'; });
  return map;
}

const icon = (html) => L.divIcon({ className: 'pin-wrap', iconSize: [0, 0], html });
export const pin = (text, active = false, side = 'above') => icon(`<span class="pin ${side}${active ? ' active' : ''}">${text}</span>`);
export const dot = () => icon('<span class="dot"><span class="station"></span></span>');
export const centreMark = () => icon('<span class="dot"><span class="station large"></span></span>');

// The size of a price label in style.css, a little generous. Its tip touches the point.
const HEIGHT = 26;
const TIP = 8;
const boxes = ({ at, text }) => {
  const half = (text.length * 9 + 18) / 2;
  const box = (side, top) => ({ side, left: at.x - half, right: at.x + half, top, bottom: top + HEIGHT });
  return [box('above', at.y - TIP - HEIGHT), box('below', at.y + TIP)];
};
const overlap = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const inside = (box, { x, y }) => x > box.left - 6 && x < box.right + 6 && y > box.top - 6 && y < box.bottom + 6;

// A price label goes where it hides no other label or point. The rest become
// station dots. The selected listing goes first and always has its label.
export function arrangePins(map, pins, selected) {
  const spots = [...pins].map(([id, p]) => ({ ...p, id, at: map.latLngToContainerPoint(p.marker.getLatLng()) }));
  spots.sort((a, b) => (b.id === selected) - (a.id === selected));
  const taken = [];
  for (const spot of spots) {
    const active = spot.id === selected;
    const hides = (box) => spots.filter((other) => other !== spot && inside(box, other.at)).length;
    const box = active
      ? boxes(spot).sort((a, b) => hides(a) - hides(b))[0]
      : boxes(spot).find((b) => !taken.some((t) => overlap(b, t)) && !hides(b));
    if (box) taken.push(box);
    const look = box ? `${box.side} ${active}` : 'dot';
    if (spot.marker.look !== look) spot.marker.setIcon(box ? pin(spot.text, active, box.side) : dot());
    spot.marker.look = look;
    spot.marker.setZIndexOffset(active ? 2000 : box ? 1000 : 0);
  }
}
