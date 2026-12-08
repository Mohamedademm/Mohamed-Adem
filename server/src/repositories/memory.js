import { randomBytes, randomUUID } from 'node:crypto';

const clone = (v) => structuredClone(v);

export class RepositoryError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/**
 * In-memory repositories (test fake). Same contract as the Mongo ones:
 * inputs must already be validated by the Zod schemas.
 */
export function createMemoryRepositories() {
  const projects = new Map();
  const messages = [];
  const admins = new Map();

  return {
    projects: {
      async list({ tech, includeDrafts = false } = {}) {
        if (tech !== undefined && typeof tech !== 'string') {
          throw new RepositoryError('BAD_FILTER', 'tech must be a string');
        }
        return [...projects.values()]
          .filter((p) => includeDrafts || p.published !== false)
          .filter((p) => tech === undefined || p.stack.some((s) => s.toLowerCase() === tech.toLowerCase()))
          .sort((a, b) => a.order - b.order)
          .map(clone);
      },
      async getBySlug(slug, { includeDrafts = false } = {}) {
        const p = projects.get(slug);
        return p && (includeDrafts || p.published !== false) ? clone(p) : null;
      },
      async create(data) {
        if (projects.has(data.slug)) throw new RepositoryError('DUPLICATE_SLUG', 'slug already exists');
        const now = new Date();
        const doc = { ...clone(data), _id: randomUUID(), createdAt: now, updatedAt: now };
        projects.set(doc.slug, doc);
        return clone(doc);
      },
      async update(slug, patch) {
        const cur = projects.get(slug);
        if (!cur) return null;
        // eslint-disable-next-line no-unused-vars
        const { _id, createdAt, slug: _slug, ...safe } = clone(patch);
        const next = { ...cur, ...safe, updatedAt: new Date() };
        projects.set(slug, next);
        return clone(next);
      },
      async remove(slug) {
        return projects.delete(slug);
      },
      async count() {
        return projects.size;
      },
    },
    messages: {
      async create({ name, email, subject, body, ipHash }) {
        const doc = { _id: randomBytes(12).toString('hex'), name, email, subject, body, ipHash, read: false, createdAt: new Date() };
        messages.push(doc);
        return clone(doc);
      },
      async list({ skip = 0, limit = 100 } = {}) {
        return [...messages].reverse().slice(skip, skip + limit).map(clone);
      },
      async countSince(ipHash, since) {
        return messages.filter((m) => m.ipHash === ipHash && m.createdAt >= since).length;
      },
      async count() {
        return messages.length;
      },
      async countUnread() {
        return messages.filter((m) => !m.read).length;
      },
      async getById(id) {
        const m = messages.find((x) => x._id === String(id));
        return m ? clone(m) : null;
      },
      async setRead(id, read) {
        const m = messages.find((x) => x._id === String(id));
        if (!m) return null;
        m.read = Boolean(read);
        return clone(m);
      },
      async remove(id) {
        const i = messages.findIndex((x) => x._id === String(id));
        if (i < 0) return false;
        messages.splice(i, 1);
        return true;
      },
    },
    admins: {
      async upsert({ email, passwordHash }) {
        const key = email.toLowerCase();
        const doc = { _id: admins.get(key)?._id ?? randomUUID(), email: key, passwordHash };
        admins.set(key, doc);
        return clone(doc);
      },
      async findByEmail(email) {
        const a = admins.get(String(email).toLowerCase());
        return a ? clone(a) : null;
      },
    },
  };
}
