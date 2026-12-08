// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const pub = (p) => fileURLToPath(new URL(`../../public${p}`, import.meta.url));
const seoSrc = (f) => fileURLToPath(new URL(`./${f}`, import.meta.url));
const DEFAULT = '/og/default.jpg';

// Lit les dimensions dans l'en-tete JPEG (marqueur SOFn), sans dependance.
function jpegSize(buf) {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) { i++; continue; }
    const m = buf[i + 1];
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
}

describe('image Open Graph par defaut', () => {
  it('og:image par defaut existe et fait 1200x630', () => {
    expect(existsSync(pub(DEFAULT))).toBe(true);
    expect(jpegSize(readFileSync(pub(DEFAULT)))).toEqual({ w: 1200, h: 630 });
  });

  it('poids <= 120 Ko', () => {
    expect(statSync(pub(DEFAULT)).size).toBeLessThanOrEqual(120 * 1024);
  });

  it('chaque og:image reference par les sources SEO existe dans client/public', () => {
    const refs = new Set([DEFAULT]);
    for (const f of ['head.js', 'Seo.jsx', 'meta.js', 'site.js']) {
      if (!existsSync(seoSrc(f))) continue;
      for (const m of readFileSync(seoSrc(f), 'utf8').matchAll(/['"`](\/og\/[A-Za-z0-9._-]+\.(?:jpg|jpeg|png|webp))['"`]/g)) refs.add(m[1]);
    }
    for (const r of refs) expect(existsSync(pub(r)), r).toBe(true);
  });
});
