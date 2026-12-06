import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = resolve(fileURLToPath(import.meta.url), '../../..');
const read = (p) => readFileSync(resolve(root, p), 'utf8');

describe('repo-hygiene', () => {
  it('.env is gitignored', () => {
    const lines = read('.gitignore')
      .split(/\r?\n/)
      .map((l) => l.trim());
    for (const entry of ['.env', 'node_modules/', 'dist/', 'coverage/']) {
      expect(lines, `${entry} missing from .gitignore`).toContain(entry);
    }
    expect(lines).toContain('!.env.example');
  });

  it('.env.example has no real-looking secret (regex)', () => {
    const text = read('.env.example');
    const values = text
      .split(/\r?\n/)
      .filter((l) => /^[A-Z_]+=/.test(l))
      .map((l) => l.slice(l.indexOf('=') + 1));
    expect(values.length).toBeGreaterThan(0);
    const forbidden = [
      /gh[pousr]_[A-Za-z0-9]{20,}/, // GitHub tokens
      /mongodb\+srv:\/\//, // Atlas
      /\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}/, // real bcrypt hash
      /[A-Za-z0-9+/_-]{32,}/, // any long random-looking token
      /@(?!example\.test)[a-z0-9-]+\.[a-z]{2,}/i, // real e-mail domain
    ];
    for (const value of values) {
      for (const re of forbidden) expect(value, `value matches ${re}`).not.toMatch(re);
    }
  });

  it('every env var read in env.js is documented in .env.example', () => {
    const envJs = read('server/src/config/env.js');
    const keys = [...envJs.matchAll(/^\s{2}([A-Z][A-Z0-9_]*):/gm)].map((m) => m[1]);
    expect(keys.length).toBeGreaterThanOrEqual(8);
    const example = read('.env.example');
    for (const key of keys) {
      expect(example, `${key} missing from .env.example`).toMatch(
        new RegExp(`^#?\\s*${key}=`, 'm'),
      );
    }
  });

  it('lockfile contains no forbidden native toolchain packages', () => {
    expect(existsSync(resolve(root, 'package-lock.json'))).toBe(true);
    const lock = JSON.parse(read('package-lock.json'));
    const names = Object.keys(lock.packages ?? {});
    for (const bad of ['rolldown', '@tailwindcss/oxide', 'lightningcss']) {
      expect(
        names.some((n) => n.endsWith(`node_modules/${bad}`) || n.includes(`node_modules/${bad}-`)),
        `${bad} found in lockfile`,
      ).toBe(false);
    }
  });
});
