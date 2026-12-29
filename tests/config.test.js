import { describe, expect, it } from 'vitest';
import { loadConfig } from '../server/config.js';

const uri = 'mongodb+srv://app:<db_password>@cluster.example.net/';

describe('database password', () => {
  it('fills the placeholder, escaping special characters', () => {
    const config = loadConfig({ MONGODB_URI: uri, DB_PASSWORD: 'a@b:c/$&' });
    expect(config.mongoUri).toBe('mongodb+srv://app:a%40b%3Ac%2F%24%26@cluster.example.net/');
  });

  it('refuses to start when the password is missing', () => {
    expect(() => loadConfig({ MONGODB_URI: uri })).toThrow('DB_PASSWORD');
  });

  it('leaves a complete string alone', () => {
    expect(loadConfig({ MONGODB_URI: 'mongodb://localhost/x' }).mongoUri).toBe('mongodb://localhost/x');
  });
});
