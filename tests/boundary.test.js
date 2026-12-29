import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { blurPoint, boxPolygon } from '../server/lib/geo.js';
import { EARTH, place, setup, teardown } from './helpers.js';

// A wide view, where a plain four-corner polygon would bend about 20 m.
const BOX = { west: 90.0, south: 23.7, east: 90.5, north: 23.9 };
const bbox = `${BOX.west},${BOX.south},${BOX.east},${BOX.north}`;
const step = 0.00005; // about 5 m
let api;

beforeAll(async () => {
  ({ api } = await setup('boundary'));
  const mid = 90.25;
  await place(mid, BOX.north - step, { title: 'in by the north edge' });
  await place(mid, BOX.north + step, { title: 'out by the north edge' });
  await place(mid, BOX.south + step, { title: 'in by the south edge' });
  await place(mid, BOX.south - step, { title: 'out by the south edge' });
  await place(BOX.east - step, 23.8, { title: 'in by the east edge' });
  await place(BOX.east + step, 23.8, { title: 'out by the east edge' });
  await place(BOX.west + step, 23.8, { title: 'in by the west edge' });
  await place(BOX.west - step, 23.8, { title: 'out by the west edge' });
});
afterAll(teardown);

describe('search this area', () => {
  it('returns exactly the pins inside the map view', async () => {
    const { body } = await api.get('/api/listings').query({ bbox });
    expect(body.items.map((i) => i.title).sort()).toEqual(
      ['in by the east edge', 'in by the north edge', 'in by the south edge', 'in by the west edge'],
    );
  });

  it('can order the view by distance from a chosen point', async () => {
    const { body } = await api.get('/api/listings').query({ bbox, lat: 23.8, lng: 90.0 });
    expect(body.items[0].title).toBe('in by the west edge');
    expect(body.total).toBe(4);
  });

  it('builds a closed ring', () => {
    const ring = boxPolygon(BOX).coordinates[0];
    expect(ring[0]).toEqual(ring.at(-1));
  });

  it.each([
    { bbox: '1,2,3' }, { bbox: '90,24,89,25' }, { bbox: '-180,-90,180,90' }, { lat: 23.7 }, { radiusKm: 2 },
    { lat: 95, lng: 90 }, { lat: 23.7, lng: 90.4, radiusKm: 500 }, { limit: 1000 }, { page: 0 }, { type: 'castle' },
    { sort: 'distance' }, { 'price[$gt]': 1, minPrice: 'abc' },
  ])('rejects %o', async (query) => {
    expect((await api.get('/api/listings').query(query)).status).toBe(400);
  });
});

describe('public pin offset', () => {
  it.each([[0], [0.25], [0.5], [0.999999]])('moves the pin 80 to 200 m (random %d)', (r) => {
    const [lng, lat] = blurPoint([90.4, 23.75], () => r);
    const rad = Math.PI / 180;
    const x = (lng - 90.4) * rad * Math.cos(23.75 * rad);
    const metres = Math.hypot(x, (lat - 23.75) * rad) * EARTH;
    expect(metres).toBeGreaterThan(78);
    expect(metres).toBeLessThan(203);
  });
});
