import { createMemoryRepositories, RepositoryError, MAX_DRAFTS, MAX_ARCHIVED } from './memory.js';

export { createMemoryRepositories, RepositoryError };

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Mongo-backed repositories. Models are imported lazily so that tests using the
 * in-memory fake never load Mongoose. Same contract as createMemoryRepositories.
 * Queries are built only from String()-coerced values (no operator injection).
 */
export async function createMongoRepositories() {
  const [{ Project }, { Message }, { Admin }, { SiteContent }, { Cv }] = await Promise.all([
    import('../models/Project.js'),
    import('../models/Message.js'),
    import('../models/Admin.js'),
    import('../models/SiteContent.js'),
    import('../models/Cv.js'),
  ]);
  const plain = (d) => (d ? d.toObject() : null);
  const castNull = (e) => {
    if (e?.name === 'CastError') return null;
    throw e;
  };
  const cvMeta = (d) =>
    d
      ? { id: String(d._id), status: d.status, sha256: d.sha256, size: d.size, uploadedAt: d.uploadedAt, publishedAt: d.publishedAt }
      : null;
  const prune = async (status, max) => {
    const old = await Cv.find({ status }).sort({ uploadedAt: -1 }).skip(max).select('_id');
    if (old.length) await Cv.deleteMany({ _id: { $in: old.map((o) => o._id) } });
  };

  return {
    projects: {
      async list({ tech, includeDrafts = false } = {}) {
        if (tech !== undefined && typeof tech !== 'string') {
          throw new RepositoryError('BAD_FILTER', 'tech must be a string');
        }
        const filter = tech === undefined ? {} : { stack: new RegExp(`^${escapeRegex(tech)}$`, 'i') };
        // Documents created before `published` existed have no field: they stay public.
        if (!includeDrafts) filter.published = { $ne: false };
        return (await Project.find(filter).sort({ order: 1 })).map(plain);
      },
      async getBySlug(slug, { includeDrafts = false } = {}) {
        const filter = { slug: String(slug) };
        if (!includeDrafts) filter.published = { $ne: false };
        return plain(await Project.findOne(filter));
      },
      async create(data) {
        try {
          return plain(await Project.create(data));
        } catch (e) {
          if (e?.code === 11000) throw new RepositoryError('DUPLICATE_SLUG', 'slug already exists');
          throw e;
        }
      },
      async update(slug, patch) {
        // eslint-disable-next-line no-unused-vars
        const { _id, createdAt, slug: _slug, ...safe } = patch;
        return plain(
          await Project.findOneAndUpdate({ slug: String(slug) }, { $set: safe }, { new: true, runValidators: true }),
        );
      },
      async remove(slug) {
        return (await Project.deleteOne({ slug: String(slug) })).deletedCount > 0;
      },
      /**
       * Replace the whole set (import), input already validated: ONE ordered bulkWrite
       * (upsert each slug, then delete the others). Not a transaction: a crash mid-way
       * leaves a mix of old and new projects; re-running the import converges.
       */
      async replaceAll(list) {
        const slugs = list.map((p) => String(p.slug));
        const ops = list.map((p) => ({
          replaceOne: { filter: { slug: String(p.slug) }, replacement: { ...p }, upsert: true },
        }));
        ops.push({ deleteMany: { filter: { slug: { $nin: slugs } } } });
        await Project.bulkWrite(ops, { ordered: true });
        return list.length;
      },
      async count() {
        return Project.countDocuments();
      },
    },
    messages: {
      async create({ name, email, subject, body, ipHash }) {
        return plain(await Message.create({ name, email, subject, body, ipHash }));
      },
      async list({ skip = 0, limit = 100 } = {}) {
        return (await Message.find().sort({ createdAt: -1 }).skip(skip).limit(limit)).map(plain);
      },
      async countSince(ipHash, since) {
        return Message.countDocuments({ ipHash: String(ipHash), createdAt: { $gte: since } });
      },
      async count() {
        return Message.countDocuments({});
      },
      async countUnread() {
        return Message.countDocuments({ read: { $ne: true } });
      },
      async getById(id) {
        return plain(await Message.findOne({ _id: String(id) }));
      },
      async setRead(id, read) {
        return plain(
          await Message.findOneAndUpdate({ _id: String(id) }, { $set: { read: Boolean(read) } }, { new: true }),
        );
      },
      async remove(id) {
        return (await Message.deleteOne({ _id: String(id) })).deletedCount > 0;
      },
    },
    site: {
      async get() {
        const d = plain(await SiteContent.findOne({ key: 'main' }));
        if (!d) return null;
        // eslint-disable-next-line no-unused-vars
        const { _id, __v, key, ...rest } = d;
        return rest;
      },
      /** Compare-and-set on meta.version (0 = nothing stored yet). Input already validated. */
      async save(content, expectedVersion) {
        const meta = { updatedAt: new Date(), version: expectedVersion + 1 };
        let doc;
        if (expectedVersion === 0) {
          try {
            doc = await SiteContent.create({ ...content, key: 'main', meta });
          } catch (e) {
            if (e?.code === 11000) throw new RepositoryError('VERSION_CONFLICT', 'stale version');
            throw e;
          }
        } else {
          doc = await SiteContent.findOneAndUpdate(
            { key: 'main', 'meta.version': expectedVersion },
            { $set: { ...content, meta } },
            { new: true },
          );
          if (!doc) throw new RepositoryError('VERSION_CONFLICT', 'stale version');
        }
        // eslint-disable-next-line no-unused-vars
        const { _id, __v, key, ...rest } = plain(doc);
        return rest;
      },
    },
    cv: {
      async create({ sha256, size, bytes }) {
        const doc = await Cv.create({ status: 'draft', sha256, size, bytes, uploadedAt: new Date(), publishedAt: null });
        await prune('draft', MAX_DRAFTS);
        return cvMeta(doc);
      },
      async list() {
        return (await Cv.find().sort({ uploadedAt: -1 })).map(cvMeta);
      },
      async getById(id) {
        return cvMeta(await Cv.findById(String(id)).catch(castNull));
      },
      async getBytes(id) {
        const d = await Cv.findById(String(id)).select('+bytes').catch(castNull);
        return d ? Buffer.from(d.bytes) : null;
      },
      async getPublished() {
        return cvMeta(await Cv.findOne({ status: 'published' }));
      },
      async publish(id) {
        const d = await Cv.findById(String(id)).catch(castNull);
        if (!d) return null;
        // Not a transaction: archive first so the unique "one published" index never conflicts.
        await Cv.updateMany({ status: 'published', _id: { $ne: d._id } }, { $set: { status: 'archived' } });
        d.status = 'published';
        d.publishedAt = new Date();
        await d.save();
        await prune('archived', MAX_ARCHIVED);
        return cvMeta(d);
      },
      async remove(id) {
        const r = await Cv.deleteOne({ _id: String(id) }).catch(castNull);
        return (r?.deletedCount ?? 0) > 0;
      },
    },
    admins: {
      async upsert({ email, passwordHash }) {
        return plain(
          await Admin.findOneAndUpdate(
            { email: email.toLowerCase() },
            { $set: { passwordHash } },
            { upsert: true, new: true },
          ),
        );
      },
      async findByEmail(email) {
        return plain(await Admin.findOne({ email: String(email).toLowerCase() }).select('+passwordHash'));
      },
    },
  };
}
