import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { setup, teardown } from './helpers.js';

let api;
beforeAll(async () => {
  ({ api } = await setup('limits', { auth: 3 }));
});
afterAll(teardown);

describe('rate limit and headers', () => {
  it('stops repeated log-in attempts', async () => {
    const statuses = [];
    for (let i = 0; i < 5; i += 1) {
      statuses.push((await api.post('/api/auth/login').send({ email: 'a@example.com', password: 'wrong-password' })).status);
    }
    expect(statuses).toEqual([401, 401, 401, 429, 429]);
  });

  it('allows OpenStreetMap tiles and sends them a Referer', async () => {
    const res = await api.get('/api/health');
    expect(res.headers['content-security-policy']).toContain('https://tile.openstreetmap.org');
    expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  });
});
