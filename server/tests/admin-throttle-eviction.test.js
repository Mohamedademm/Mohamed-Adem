import { describe, expect, it } from 'vitest';
import { createAccountThrottle } from '../src/middleware/accountThrottle.js';

describe('throttle: eviction and trusted IP', () => {
  it('a flood of bogus accounts does not evict the real account global counter', () => {
    const th = createAccountThrottle({ limit: 1000, globalLimit: 3, now: () => 0 });
    for (let i = 0; i < 3; i++) th.fail('admin@example.test', `9.9.9.${i}`);
    expect(th.retryAfter('admin@example.test', '8.8.8.8')).toBeGreaterThan(0);
    for (let i = 0; i < 3000; i++) th.fail(`bogus${i}@example.test`, '7.7.7.7');
    expect(th.retryAfter('admin@example.test', '8.8.8.8')).toBeGreaterThan(0);
  });

  it('the trusted IP is not locked by its own typos', () => {
    const th = createAccountThrottle({ limit: 3, now: () => 0 });
    th.success('admin@example.test', '5.5.5.5');
    for (let i = 0; i < 5; i++) th.fail('admin@example.test', '5.5.5.5');
    expect(th.retryAfter('admin@example.test', '5.5.5.5')).toBe(0);
    for (let i = 0; i < 3; i++) th.fail('admin@example.test', '6.6.6.6');
    expect(th.retryAfter('admin@example.test', '6.6.6.6')).toBeGreaterThan(0);
  });
});
