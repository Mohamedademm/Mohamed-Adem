import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';

const script = resolve(fileURLToPath(import.meta.url), '../../scripts/hash-password.js');
const PASSWORD = 'Correct-Horse-Battery-9'; // throwaway, test only

function run(input) {
  const cwd = mkdtempSync(join(tmpdir(), 'hashpw-'));
  try {
    const before = readdirSync(cwd);
    const r = spawnSync(process.execPath, [script], { input, cwd, encoding: 'utf8', timeout: 30000 });
    return { ...r, cwdBefore: before, cwdAfter: readdirSync(cwd) };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

describe('hash-password.js', () => {
  it('prints only a verifiable bcrypt hash; password never echoed; nothing written', async () => {
    const r = run(`${PASSWORD}\n`);
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/^\$2[aby]\$12\$[./A-Za-z0-9]{53}\n$/);
    expect(await bcrypt.compare(PASSWORD, r.stdout.trim())).toBe(true);
    expect(r.stdout).not.toContain(PASSWORD);
    expect(r.stderr).not.toContain(PASSWORD);
    expect(r.cwdAfter).toEqual(r.cwdBefore);
  });

  it('only the trailing newline is stripped (CRLF too), spaces count', async () => {
    const r = run(`${PASSWORD} \r\n`);
    expect(await bcrypt.compare(`${PASSWORD} `, r.stdout.trim())).toBe(true);
    expect(await bcrypt.compare(PASSWORD, r.stdout.trim())).toBe(false);
  }, 30000); // processus + 2 bcrypt : depasse 5 s quand la machine est chargee

  it.each([[''], ['short\n'], [`${'x'.repeat(73)}\n`]])(
    'refuses a bad password (%#): exit 1, empty stdout, password not echoed',
    (input) => {
      const r = run(input);
      expect(r.status).toBe(1);
      expect(r.stdout).toBe('');
      expect(r.stderr).toMatch(/^hash-password: /);
      if (input.trim()) expect(r.stderr).not.toContain(input.trim());
    },
  );

  it('source has no file-write or argv/env password channel', () => {
    const src = readFileSync(script, 'utf8');
    expect(src).not.toMatch(/writeFile|appendFile|createWriteStream|node:fs|process\.argv\[2\]|process\.env/);
  });
});
