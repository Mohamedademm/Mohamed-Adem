import { describe, it, expect } from 'vitest';
import { projectCreateSchema, projectUpdateSchema } from '../src/schemas/project.js';
import { messageInputSchema } from '../src/schemas/message.js';
import { loginSchema } from '../src/schemas/auth.js';
import { createMemoryRepositories } from '../src/repositories/index.js';

const bi = (t) => ({ fr: `${t} fr`, en: `${t} en` });
const valid = () => ({
  slug: 'demo-1',
  title: bi('t'),
  summary: bi('s'),
  problem: bi('p'),
  solution: bi('so'),
  result: bi('r'),
  stack: ['React'],
  role: 'Dev',
  repos: ['https://github.com/Mohamedademm/demo'],
  demo: { type: 'live', url: 'https://demo.example.test' },
  media: [],
  featured: false,
  order: 1,
  toConfirm: false,
});
const validMsg = () => ({ name: 'Ada', email: 'ada@example.test', subject: 'Hi', body: 'Hello there' });

describe('project schema', () => {
  it('accepts a valid project', () => {
    expect(projectCreateSchema.safeParse(valid()).success).toBe(true);
  });
  it('project schema rejects unknown field', () => {
    expect(projectCreateSchema.safeParse({ ...valid(), isAdmin: true }).success).toBe(false);
    expect(projectCreateSchema.safeParse({ ...valid(), title: { ...bi('t'), de: 'x' } }).success).toBe(false);
    expect(projectUpdateSchema.safeParse({ createdAt: 'x' }).success).toBe(false);
  });
  it('project schema rejects javascript: URL', () => {
    const demo = { type: 'live', url: 'javascript:alert(1)' };
    expect(projectCreateSchema.safeParse({ ...valid(), demo }).success).toBe(false);
    expect(projectCreateSchema.safeParse({ ...valid(), repos: ['javascript:alert(1)'] }).success).toBe(false);
    expect(projectCreateSchema.safeParse({ ...valid(), repos: ['https://evil.example.test/x'] }).success).toBe(false);
    const media = [{ url: 'data:text/html,x', alt: bi('a') }];
    expect(projectCreateSchema.safeParse({ ...valid(), media }).success).toBe(false);
  });
  it('slug rejects uppercase and path chars', () => {
    for (const slug of ['Demo', '../etc', 'a/b', 'a b', '']) {
      expect(projectCreateSchema.safeParse({ ...valid(), slug }).success).toBe(false);
    }
  });
  it('rejects overlong fields', () => {
    const summary = { fr: 'x'.repeat(501), en: 'y' };
    expect(projectCreateSchema.safeParse({ ...valid(), summary }).success).toBe(false);
  });
});

describe('message schema', () => {
  it('accepts a valid message', () => {
    expect(messageInputSchema.safeParse(validMsg()).success).toBe(true);
  });
  it('message schema rejects 10k body', () => {
    expect(messageInputSchema.safeParse({ ...validMsg(), body: 'x'.repeat(10000) }).success).toBe(false);
  });
  it('rejects invalid email and unknown field (ip)', () => {
    expect(messageInputSchema.safeParse({ ...validMsg(), email: 'nope' }).success).toBe(false);
    expect(messageInputSchema.safeParse({ ...validMsg(), ip: '1.2.3.4' }).success).toBe(false);
  });
});

describe('auth schema', () => {
  it('rejects unknown field and accepts valid', () => {
    expect(loginSchema.safeParse({ email: 'a@example.test', password: 'x', role: 'admin' }).success).toBe(false);
    expect(loginSchema.safeParse({ email: 'a@example.test', password: 'x' }).success).toBe(true);
  });
});

describe('memory repositories', () => {
  it('lists sorted by order, filters by tech, rejects duplicate slug', async () => {
    const r = createMemoryRepositories();
    await r.projects.create({ ...valid(), slug: 'b', order: 2, stack: ['Node'] });
    await r.projects.create({ ...valid(), slug: 'a', order: 1 });
    expect((await r.projects.list()).map((p) => p.slug)).toEqual(['a', 'b']);
    expect((await r.projects.list({ tech: 'node' })).map((p) => p.slug)).toEqual(['b']);
    await expect(r.projects.create({ ...valid(), slug: 'a' })).rejects.toMatchObject({ code: 'DUPLICATE_SLUG' });
  });
  it('update cannot change _id, createdAt or slug', async () => {
    const r = createMemoryRepositories();
    const c = await r.projects.create(valid());
    const u = await r.projects.update('demo-1', { _id: 'hack', createdAt: new Date(0), slug: 'other', order: 9 });
    expect(u._id).toBe(c._id);
    expect(u.createdAt).toEqual(c.createdAt);
    expect(u.slug).toBe('demo-1');
    expect(u.order).toBe(9);
  });
});
