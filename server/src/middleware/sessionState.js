import { randomBytes } from 'node:crypto';

const states = new WeakMap();

/**
 * Server-side session state shared by login, logout and requireAdmin for one env object.
 * `counter` is bumped at logout: older tokens (other counter) are refused.
 * `boot` is random per process: tokens issued before a restart are refused too
 * (a restart can never resurrect a token revoked by a logout).
 */
export function getSessionState(env) {
  let s = states.get(env);
  if (!s) {
    s = {
      boot: randomBytes(8).toString('hex'),
      counter: 0,
      claims() {
        return { sv: s.counter, bt: s.boot };
      },
      /** Tokens without claims (never issued by login) only pass while nothing was revoked. */
      accepts(payload) {
        if (payload.sv === undefined && payload.bt === undefined) return s.counter === 0;
        return payload.bt === s.boot && payload.sv === s.counter;
      },
      revoke() {
        s.counter += 1;
      },
    };
    states.set(env, s);
  }
  return s;
}
