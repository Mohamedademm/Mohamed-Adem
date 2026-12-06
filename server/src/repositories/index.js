import { createMemoryRepositories, RepositoryError } from './memory.js';

export { createMemoryRepositories, RepositoryError };

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Mongo-backed repositories. Models are imported lazily so that tests using the
 * in-memory fake never load Mongoose. Same contract as createMemoryRepositories.
 * Queries are built only from String()-coerced values (no operator injection).
 */
export async function createMongoRepositories() {
  const [{ Project }, { Message }, { Admin }] = await Promise.all([
    import('../models/Project.js'),
    import('../models/Message.js'),
    import('../models/Admin.js'),
  ]);
  const plain = (d) => (d ? d.toObject() : null);

  return {
    projects: {
      async list({ tech } = {}) {
        if (tech !== undefined && typeof tech !== 'string') {
          throw new RepositoryError('BAD_FILTER', 'tech must be a string');
        }
        const filter = tech === undefined ? {} : { stack: new RegExp(`^${escapeRegex(tech)}$`, 'i') };
        return (await Project.find(filter).sort({ order: 1 })).map(plain);
      },
      async getBySlug(slug) {
        return plain(await Project.findOne({ slug: String(slug) }));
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
