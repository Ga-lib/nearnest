import sharp from 'sharp';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Enquiry, Listing, Photo, Report } from '../server/models.js';
import { listingBody, makeUser, setup, teardown } from './helpers.js';

let api;
let owner;
let stranger;
let admin;
let id;
let png;

beforeAll(async () => {
  ({ api } = await setup('permissions'));
  owner = await makeUser(api);
  stranger = await makeUser(api);
  admin = await makeUser(api, { admin: true });
  png = await sharp({ create: { width: 2000, height: 1000, channels: 3, background: '#789' } })
    .withExif({ IFD0: { Copyright: 'private note' } }).png().toBuffer();
});
beforeEach(async () => {
  await Promise.all([Listing, Photo, Enquiry, Report].map((m) => m.deleteMany({})));
  const res = await api.post('/api/listings').set(owner.auth).send(listingBody());
  id = res.body.listing.id;
});
afterAll(teardown);

const upload = (who, buffer = png) =>
  api.post(`/api/listings/${id}/photos`).set(who.auth).attach('photo', buffer, 'room.png');

describe('private fields', () => {
  it('never appear in any public response', async () => {
    await upload(owner);
    await api.put(`/api/me/favourites/${id}`).set(stranger.auth);
    const responses = await Promise.all([
      api.get('/api/listings'),
      api.get('/api/listings').query({ lat: 23.7461, lng: 90.3742, radiusKm: 3 }),
      api.get(`/api/listings/${id}`),
      api.get(`/api/listings/${id}`).set(stranger.auth),
      api.get('/api/me/favourites').set(stranger.auth),
    ]);
    for (const res of responses) {
      expect(res.status).toBe(200);
      const text = JSON.stringify(res.body);
      expect(text).toContain('Bright two room flat');
      for (const secret of ['House 12', '01711', 'exactLocation', 'address', 'phone', '23.7461,', 'owner']) {
        expect(text).not.toContain(secret);
      }
    }
  });

  it('the public pin is not the real pin', async () => {
    const { body } = await api.get(`/api/listings/${id}`);
    expect(body.listing.location).not.toEqual({ lat: 23.7461, lng: 90.3742 });
  });

  it('owner and admin can read them, others cannot', async () => {
    for (const who of [owner, admin]) {
      const res = await api.get(`/api/listings/${id}/private`).set(who.auth);
      expect(res.body.listing.phone).toBe('01711-000000');
    }
    expect((await api.get(`/api/listings/${id}/private`).set(stranger.auth)).status).toBe(403);
    expect((await api.get(`/api/listings/${id}/private`)).status).toBe(401);
  });

  it.each(['Call 01712345678 today', 'Call ০১৭১২৩৪৫৬৭৮', 'ring +880 17-12 345 678'])(
    'refuses a phone number in public text: %s', async (description) => {
      const res = await api.post('/api/listings').set(owner.auth).send(listingBody({ description }));
      expect(res.status).toBe(400);
    });
});

describe('who may change a listing', () => {
  it('blocks strangers and visitors', async () => {
    const body = listingBody({ title: 'Taken over by someone' });
    expect((await api.put(`/api/listings/${id}`).set(stranger.auth).send(body)).status).toBe(403);
    expect((await api.delete(`/api/listings/${id}`).set(stranger.auth)).status).toBe(403);
    expect((await upload(stranger)).status).toBe(403);
    expect((await api.put(`/api/listings/${id}`).send(body)).status).toBe(401);
    expect((await api.delete(`/api/listings/${id}`)).status).toBe(401);
    expect((await api.delete(`/api/listings/${id}`).set({ Authorization: 'Bearer forged.token.here' })).status).toBe(401);
    expect((await Listing.findById(id)).title).toBe('Bright two room flat');
  });

  it.each([['owner', () => owner], ['admin', () => admin]])('lets the %s edit and delete', async (_label, who) => {
    const res = await api.put(`/api/listings/${id}`).set(who().auth).send(listingBody({ price: 17000 }));
    expect(res.body.listing.price).toBe(17000);
    expect((await api.delete(`/api/listings/${id}`).set(who().auth)).status).toBe(204);
    expect(await Listing.countDocuments()).toBe(0);
  });

  it('keeps the public pin still unless the real pin moves', async () => {
    const before = (await api.get(`/api/listings/${id}`)).body.listing.location;
    await api.put(`/api/listings/${id}`).set(owner.auth).send(listingBody({ price: 16000 }));
    expect((await api.get(`/api/listings/${id}`)).body.listing.location).toEqual(before);
  });

  it('ignores attempts to set protected fields', async () => {
    for (const extra of [{ owner: stranger.id }, { status: 'removed' }, { isDemo: true }, { publicLocation: {} }]) {
      expect((await api.post('/api/listings').set(owner.auth).send(listingBody(extra))).status).toBe(400);
    }
    const res = await api.post('/api/auth/register')
      .send({ name: 'Sneaky', email: 'sneak@example.com', password: 'correct-horse-9', role: 'admin' });
    expect(res.status).toBe(400);
  });

  it('does not let anyone register the admin email', async () => {
    const res = await api.post('/api/auth/register')
      .send({ name: 'Squatter', email: 'BOSS@example.com', password: 'correct-horse-9' });
    expect(res.status).toBe(409);
  });
});

describe('photos', () => {
  it('are shrunk to WebP with EXIF removed', async () => {
    const res = await upload(owner);
    expect(res.status).toBe(201);
    const file = await api.get(res.body.listing.photos[0]).buffer(true);
    const meta = await sharp(file.body).metadata();
    expect([meta.format, meta.width, meta.exif]).toEqual(['webp', 1280, undefined]);
  });

  it('refuses fake, oversized and excess files', async () => {
    expect((await upload(owner, Buffer.from('<?php echo 1; ?>'))).status).toBe(400);
    expect((await upload(owner, Buffer.alloc(3 * 1024 * 1024))).status).toBe(413);
    const results = await Promise.all(Array.from({ length: 7 }, () => upload(owner)));
    expect(results.filter((r) => r.status === 201)).toHaveLength(5);
    expect(await Photo.countDocuments()).toBe(5);
  });
});

describe('enquiries, reports and removal', () => {
  const note = { message: 'Is it still free next month?', contact: 'me@example.com' };

  it('shows an enquiry only to the owner', async () => {
    expect((await api.post(`/api/listings/${id}/enquiries`).set(stranger.auth).send(note)).status).toBe(201);
    expect((await api.get('/api/me/enquiries').set(owner.auth)).body.items[0].contact).toBe('me@example.com');
    expect((await api.get('/api/me/enquiries').set(stranger.auth)).body.items).toEqual([]);
  });

  it('lets only an admin see reports and remove the listing', async () => {
    await upload(owner);
    const photo = (await api.get(`/api/listings/${id}`)).body.listing.photos[0];
    await api.post(`/api/listings/${id}/report`).set(stranger.auth).send({ reason: 'Looks like a scam' });
    for (const who of [owner, stranger]) {
      expect((await api.get('/api/admin/reports').set(who.auth)).status).toBe(403);
      expect((await api.post(`/api/admin/listings/${id}/remove`).set(who.auth)).status).toBe(403);
    }
    expect((await api.get('/api/admin/reports').set(admin.auth)).body.items).toHaveLength(1);
    expect((await api.post(`/api/admin/listings/${id}/remove`).set(admin.auth)).status).toBe(200);
    expect((await api.get(`/api/listings/${id}`)).status).toBe(404);
    expect((await api.get(photo)).status).toBe(404);
    expect((await api.get('/api/listings')).body.total).toBe(0);
    expect((await api.put(`/api/listings/${id}`).set(owner.auth).send(listingBody())).status).toBe(403);
    expect((await api.delete(`/api/listings/${id}`).set(owner.auth)).status).toBe(403);
  });
});
