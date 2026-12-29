import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Listing } from '../server/models.js';
import { north, place, setup, teardown } from './helpers.js';

const LNG = 90.4;
const LAT = 23.75;
let api;
const search = async (query) => (await api.get('/api/listings').query(query)).body;
const titles = (body) => body.items.map((i) => i.title);

beforeAll(async () => {
  ({ api } = await setup('distance'));
  await place(LNG, north(LAT, 3000), { title: 'at three km', price: 5000 });
  await place(LNG, north(LAT, 100), { title: 'at hundred m', price: 30000 });
  await place(LNG, north(LAT, 999), { title: 'just inside', price: 20000 });
  await place(LNG, north(LAT, 1001), { title: 'just outside', price: 10000 });
  await place(LNG, north(LAT, 50), { title: 'removed one', status: 'removed' });
});
afterAll(teardown);

describe('distance search', () => {
  it('keeps what is inside the radius and drops what is just outside', async () => {
    const body = await search({ lat: LAT, lng: LNG, radiusKm: 1 });
    expect(titles(body)).toEqual(['at hundred m', 'just inside']);
    expect(body.total).toBe(2);
  });

  it('reports the distance in metres, nearest first', async () => {
    const body = await search({ lat: LAT, lng: LNG, radiusKm: 5 });
    const distances = body.items.map((i) => i.distanceM);
    expect(distances).toEqual([100, 999, 1001, 3000]);
  });

  it('can sort the same matches by price', async () => {
    const body = await search({ lat: LAT, lng: LNG, radiusKm: 5, sort: 'price_asc' });
    expect(body.items.map((i) => i.price)).toEqual([5000, 10000, 20000, 30000]);
  });

  it('paginates without repeating or losing rows', async () => {
    const pages = await Promise.all([1, 2].map((page) => search({ lat: LAT, lng: LNG, radiusKm: 5, limit: 3, page })));
    expect(pages[0].pages).toBe(2);
    expect(pages.flatMap(titles)).toEqual(['at hundred m', 'just inside', 'just outside', 'at three km']);
  });

  it('applies filters inside the geo query', async () => {
    const body = await search({ lat: LAT, lng: LNG, radiusKm: 5, maxPrice: 10000 });
    expect(body.total).toBe(2);
  });

  it('runs on the 2dsphere index', async () => {
    const indexes = await Listing.collection.indexes();
    expect(indexes.find((i) => i.name === 'geo_search').key.publicLocation).toBe('2dsphere');
    const plan = await Listing.aggregate([
      { $geoNear: { near: { type: 'Point', coordinates: [LNG, LAT] }, key: 'publicLocation', distanceField: 'd', spherical: true } },
    ]).explain('queryPlanner');
    expect(JSON.stringify(plan)).toContain('GEO_NEAR_2DSPHERE');
  });
});
