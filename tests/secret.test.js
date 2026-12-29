import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { storedSecret } from '../server/lib/secret.js';
import { setup, teardown } from './helpers.js';

beforeAll(() => setup('secret'));
afterAll(teardown);

describe('signing key', () => {
  it('is long, and the same after a restart', async () => {
    const first = await storedSecret();
    expect(first.length).toBeGreaterThanOrEqual(32);
    expect(await storedSecret()).toBe(first);
  });
});
