import { randomBytes, randomUUID } from 'node:crypto';

const clone = (v) => structuredClone(v);
export const MAX_DRAFTS = 3;
export const MAX_ARCHIVED = 3;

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
  let site = null;
  const cvs = new Map();

  const cvMeta = ({ bytes, ...m }) => clone(m); // eslint-disable-line no-unused-vars
  const pruneOldest = (status, max) => {
    const rows = [...cvs.values()].filter((x) => x.status === status).sort((a, b) => a.uploadedAt - b.uploadedAt);
    while (rows.length > max) cvs.delete(rows.shift().id);
  };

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
      /** Replace the whole set (import). Input already validated; existing slugs keep their createdAt. */
      async replaceAll(list) {
        const now = new Date();
        const next = new Map();
        for (const data of list) {
          const old = projects.get(data.slug);
          next.set(data.slug, { ...clone(data), _id: old?._id ?? randomUUID(), createdAt: old?.createdAt ?? now, updatedAt: now });
        }
        projects.clear();
        for (const [k, v] of next) projects.set(k, v);
        return next.size;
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
    site: {
      async get() {
        return site ? clone(site) : null;
      },
      /** Compare-and-set on meta.version (0 = nothing stored yet). Input already validated. */
      async save(content, expectedVersion) {
        const cur = site?.meta.version ?? 0;
        if (cur !== expectedVersion) throw new RepositoryError('VERSION_CONFLICT', 'stale version');
        site = { ...clone(content), meta: { updatedAt: new Date(), version: cur + 1 } };
        return clone(site);
      },
    },
    cv: {
      // Versions: at most MAX_DRAFTS drafts and MAX_ARCHIVED archived (+1 published).
      async create({ sha256, size, bytes }) {
        const doc = { id: randomUUID(), status: 'draft', sha256, size, bytes: Buffer.from(bytes), uploadedAt: new Date(), publishedAt: null };
        cvs.set(doc.id, doc);
        pruneOldest('draft', MAX_DRAFTS);
        return cvMeta(doc);
      },
      async list() {
        return [...cvs.values()].sort((a, b) => b.uploadedAt - a.uploadedAt).map(cvMeta);
      },
      async getById(id) {
        const d = cvs.get(String(id));
        return d ? cvMeta(d) : null;
      },
      async getBytes(id) {
        const d = cvs.get(String(id));
        return d ? Buffer.from(d.bytes) : null;
      },
      async getPublished() {
        const d = [...cvs.values()].find((x) => x.status === 'published');
        return d ? cvMeta(d) : null;
      },
      /** Publish a draft or an archived version; the previous published one becomes archived. */
      async publish(id) {
        const d = cvs.get(String(id));
        if (!d) return null;
        for (const x of cvs.values()) if (x.status === 'published' && x !== d) x.status = 'archived';
        d.status = 'published';
        d.publishedAt = new Date();
        pruneOldest('archived', MAX_ARCHIVED);
        return cvMeta(d);
      },
      async remove(id) {
        return cvs.delete(String(id));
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
