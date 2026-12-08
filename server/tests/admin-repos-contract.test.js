import { describe, expect, it, vi } from 'vitest';
import { createMemoryRepositories } from '../src/repositories/memory.js';
import { validProject } from './admin-helpers.js';

// Contract exercised on the memory fake (mongoose is verified below by the queries it builds).
describe('repository contract (memory fake)', () => {
  it('projects: drafts hidden unless includeDrafts, legacy docs without the flag are public', async () => {
    const r = createMemoryRepositories();
    await r.projects.create(validProject('a', { published: false }));
    await r.projects.create(validProject('b', { published: true }));
    await r.projects.create(validProject('c'));
    expect((await r.projects.list()).map((p) => p.slug).sort()).toEqual(['b', 'c']);
    expect((await r.projects.list({ includeDrafts: true })).map((p) => p.slug).sort()).toEqual(['a', 'b', 'c']);
    expect(await r.projects.getBySlug('a')).toBeNull();
    expect((await r.projects.getBySlug('a', { includeDrafts: true })).slug).toBe('a');
  });

  it('messages: ids are 24-hex, setRead/getById/remove/count/countUnread', async () => {
    const r = createMemoryRepositories();
    const m = await r.messages.create({ name: 'n', email: 'e@example.test', subject: 's', body: 'b', ipHash: 'h' });
    expect(m._id).toMatch(/^[0-9a-f]{24}$/);
    expect(await r.messages.count()).toBe(1);
    expect(await r.messages.countUnread()).toBe(1);
    expect((await r.messages.setRead(m._id, true)).read).toBe(true);
    expect(await r.messages.countUnread()).toBe(0);
    expect(await r.messages.setRead('f'.repeat(24), true)).toBeNull();
    expect(await r.messages.getById('f'.repeat(24))).toBeNull();
    expect(await r.messages.remove(m._id)).toBe(true);
    expect(await r.messages.remove(m._id)).toBe(false);
  });
});

// Mongoose repositories: models are replaced by recorders; asserts the queries built.
// NOT proven against a real database.
describe('mongo repositories: constructed queries', () => {
  async function build() {
    const calls = [];
    const chain = (result) => {
      const p = Promise.resolve(result);
      const c = { sort: () => c, skip: () => c, limit: () => c, then: p.then.bind(p), catch: p.catch.bind(p) };
      return c;
    };
    const doc = (o) => ({ toObject: () => o });
    const Project = {
      find: (f) => (calls.push(['Project.find', f]), chain([])),
      findOne: (f) => (calls.push(['Project.findOne', f]), Promise.resolve(doc({ slug: 'x' }))),
    };
    const Message = {
      countDocuments: (f) => (calls.push(['Message.countDocuments', f]), Promise.resolve(2)),
      findOne: (f) => (calls.push(['Message.findOne', f]), Promise.resolve(null)),
      findOneAndUpdate: (f, u, o) => (calls.push(['Message.findOneAndUpdate', f, u, o]), Promise.resolve(null)),
      deleteOne: (f) => (calls.push(['Message.deleteOne', f]), Promise.resolve({ deletedCount: 1 })),
    };
    vi.resetModules();
    vi.doMock('../src/models/Project.js', () => ({ Project }));
    vi.doMock('../src/models/Message.js', () => ({ Message }));
    vi.doMock('../src/models/Admin.js', () => ({ Admin: {} }));
    const { createMongoRepositories } = await import('../src/repositories/index.js');
    return { repos: await createMongoRepositories(), calls };
  }

  it('public list/get exclude drafts; admin variants do not filter', async () => {
    const { repos, calls } = await build();
    await repos.projects.list();
    await repos.projects.list({ tech: 'React' });
    await repos.projects.list({ includeDrafts: true });
    await repos.projects.getBySlug('s');
    await repos.projects.getBySlug('s', { includeDrafts: true });
    expect(calls[0]).toEqual(['Project.find', { published: { $ne: false } }]);
    expect(calls[1][1].published).toEqual({ $ne: false });
    expect(calls[1][1].stack).toBeInstanceOf(RegExp);
    expect(calls[2]).toEqual(['Project.find', {}]);
    expect(calls[3]).toEqual(['Project.findOne', { slug: 's', published: { $ne: false } }]);
    expect(calls[4]).toEqual(['Project.findOne', { slug: 's' }]);
  });

  it('message queries use String()-coerced ids and a plain $set of read only', async () => {
    const { repos, calls } = await build();
    expect(await repos.messages.count()).toBe(2);
    await repos.messages.countUnread();
    await repos.messages.getById({ $ne: null });
    expect(await repos.messages.setRead('a'.repeat(24), 1)).toBeNull();
    expect(await repos.messages.remove('a'.repeat(24))).toBe(true);
    expect(calls[1]).toEqual(['Message.countDocuments', { read: { $ne: true } }]);
    expect(calls[2]).toEqual(['Message.findOne', { _id: '[object Object]' }]);
    expect(calls[3]).toEqual([
      'Message.findOneAndUpdate',
      { _id: 'a'.repeat(24) },
      { $set: { read: true } },
      { new: true },
    ]);
    expect(calls[4]).toEqual(['Message.deleteOne', { _id: 'a'.repeat(24) }]);
  });
});
