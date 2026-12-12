import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env.js';

const valid = {
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://localhost:27017/portfolio_test',
  JWT_SECRET: 'test-secret-test-secret-test-secret',
  ADMIN_EMAIL: 'admin@example.test',
  ADMIN_PASSWORD_HASH: 'change-me',
};

describe('env', () => {
  it('accepts a valid environment and applies defaults', () => {
    const env = loadEnv(valid);
    expect(env.PORT).toBe(4000);
    expect(env.CLIENT_ORIGIN).toBe('http://localhost:5173');
    expect(env.GITHUB_TOKEN).toBeUndefined();
  });

  it('env refuses missing JWT_SECRET', () => {
    const rest = { ...valid };
    delete rest.JWT_SECRET;
    expect(() => loadEnv(rest)).toThrow(/JWT_SECRET/);
  });

  it('env refuses a too-short JWT_SECRET without echoing its value', () => {
    const bad = { ...valid, JWT_SECRET: 'tooshort-value' };
    expect(() => loadEnv(bad)).toThrow(/JWT_SECRET/);
    expect(() => loadEnv(bad)).not.toThrow(/tooshort-value/);
  });

  it('treats an empty optional GITHUB_TOKEN as unset', () => {
    expect(loadEnv({ ...valid, GITHUB_TOKEN: '' }).GITHUB_TOKEN).toBeUndefined();
  });
});
