import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../server/app.js';
import { loadConfig } from '../server/config.js';
import { Listing, User } from '../server/models.js';

const roomy = { api: 100000, auth: 100000, write: 100000, message: 100000 };

export async function setup(name, rateLimits = roomy) {
  const config = loadConfig({
    MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017',
    MONGODB_DB: `nearnest_test_${name}`,
    ADMIN_EMAIL: 'boss@example.com',
    JWT_SECRET: 'test-only-secret-that-is-long-enough-123456',
  });
  await mongoose.connect(config.mongoUri, { dbName: config.dbName });
  await mongoose.connection.db.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  return { config, api: request(createApp(config, { rateLimits })) };
}

export async function teardown() {
  await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect();
}

let n = 0;
export async function makeUser(api, { admin = false } = {}) {
  n += 1;
  const res = await api.post('/api/auth/register')
    .send({ name: `Person ${n}`, email: `p${n}-${Date.now()}@example.com`, password: 'correct-horse-9' });
  if (res.status !== 201) throw new Error(JSON.stringify(res.body));
  if (admin) await User.updateOne({ _id: res.body.user.id }, { role: 'admin' });
  return { id: res.body.user.id, auth: { Authorization: `Bearer ${res.body.token}` } };
}

export const listingBody = (over = {}) => ({
  title: 'Bright two room flat', description: 'Quiet lane, south facing.', type: 'flat', price: 15000, rooms: 2,
  sizeSqft: 800, area: 'Dhanmondi', address: 'House 12, Road 5, Dhanmondi', phone: '01711-000000',
  location: { lat: 23.7461, lng: 90.3742 }, ...over,
});

// Inserts straight into the database so tests control the public pin exactly.
export function place(lng, lat, over = {}) {
  const at = { type: 'Point', coordinates: [lng, lat] };
  return Listing.create({
    owner: new mongoose.Types.ObjectId(), title: 'Test home listing', type: 'flat', price: 10000, rooms: 1,
    area: 'Dhanmondi', address: 'secret street 1', phone: '01700000000', exactLocation: at, publicLocation: at, ...over,
  });
}

// MongoDB measures GeoJSON distances on a sphere of this radius.
export const EARTH = 6378100;
export const north = (lat, metres) => lat + (metres / EARTH) * (180 / Math.PI);
