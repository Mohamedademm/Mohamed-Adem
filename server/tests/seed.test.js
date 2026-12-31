import { describe, expect, it } from 'vitest';
import { projectsSeed } from '../src/seed/projects.seed.js';
import { assertSafeTarget, seedProjects, SeedRefusedError } from '../src/seed/run.js';
import { createMemoryRepositories } from '../src/repositories/memory.js';
import { projectCreateSchema } from '../src/schemas/project.js';

describe('seed', () => {
  it('seed yields 9 unique slugs', async () => {
    const repos = createMemoryRepositories();
    expect(await seedProjects(repos)).toBe(9);
    expect(new Set(projectsSeed.map((p) => p.slug)).size).toBe(9);
    for (const p of projectsSeed) expect(projectCreateSchema.safeParse(p).success).toBe(true);
  });

  it('seed is idempotent', async () => {
    const repos = createMemoryRepositories();
    await seedProjects(repos);
    expect(await seedProjects(repos)).toBe(9);
    expect(await repos.projects.count()).toBe(9);
  });

  it('seed refuses atlas uri', () => {
    expect(() => assertSafeTarget({ uri: 'mongodb+srv://u@cluster.example.net/db', nodeEnv: 'development' })).toThrow(
      SeedRefusedError,
    );
    expect(() => assertSafeTarget({ uri: 'mongodb://localhost/db', nodeEnv: 'production' })).toThrow(SeedRefusedError);
    expect(() => assertSafeTarget({ uri: 'mongodb://localhost/db', nodeEnv: 'development' })).not.toThrow();
    expect(() =>
      assertSafeTarget({ uri: 'mongodb+srv://x', nodeEnv: 'production', argv: ['--force-i-know'] }),
    ).not.toThrow();
  });

  it('every project has fr and en text, a repo or demo, live urls only for the deployed one', () => {
    for (const p of projectsSeed) {
      for (const k of ['title', 'summary', 'problem', 'solution', 'result']) {
        expect(p[k].fr.trim().length).toBeGreaterThan(0);
        expect(p[k].en.trim().length).toBeGreaterThan(0);
      }
      expect(p.repos.length + (p.demo.url ? 1 : 0)).toBeGreaterThan(0);
    }
    const live = projectsSeed.filter((p) => p.demo.type === 'live').map((p) => p.repos[0].split('/').pop());
    expect(live).toEqual(['AL_amin']); // la demo ayoub-pfe n'existe plus (404)
  });

  it('no project invents a metric without toConfirm', () => {
    const metric = /\d+\s?(%|ms|users|utilisateurs|clients|ventes|sales|k\b|M\b)/i;
    for (const p of projectsSeed) {
      const text = ['summary', 'problem', 'solution', 'result'].map((k) => `${p[k].fr} ${p[k].en}`).join(' ');
      if (metric.test(text)) expect(p.toConfirm).toBe(true);
    }
    // unverified projects are flagged
    expect(projectsSeed.filter((p) => p.toConfirm).length).toBeGreaterThanOrEqual(1);
  });
});
