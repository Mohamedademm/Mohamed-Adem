import { siteContentSchema, siteUpdateSchema } from '../schemas/site.js';
import { siteSeed } from '../seed/site.seed.js';
import { hasOperatorKey } from './projects.js';
import { RepositoryError } from '../repositories/index.js';

const fail = (res, status, code, message, details) =>
  res.status(status).json({ error: { code, message, ...(details ? { details } : {}) } });

const fieldErrors = (zerr) =>
  Object.fromEntries(zerr.issues.map((i) => [i.path.join('.') || '_', i.message]));

/** Public view: private contact values never leave unless explicitly visible. */
export function toPublicSite(doc) {
  const { contact, ...rest } = doc;
  delete rest.toConfirm; // etat editorial interne, jamais public
  const publicContact = { city: contact.city };
  for (const f of ['email', 'phone']) {
    if (contact[f]?.visible === true && contact[f].value) publicContact[f] = { value: contact[f].value };
  }
  return { ...rest, contact: publicContact };
}

export function createSiteController(repos) {
  // Stored document, or the (unsaved) seed at version 0 so the public site works before the first save.
  const load = async () => {
    const stored = await repos.site.get();
    if (stored) return stored;
    return { ...structuredClone(siteSeed), meta: { updatedAt: null, version: 0 } };
  };

  return {
    async getPublic(_req, res) {
      res.set('Cache-Control', 'no-cache'); // revalidate every time; Express adds the ETag
      return res.json({ site: toPublicSite(await load()) });
    },

    async getAdmin(_req, res) {
      res.set('Cache-Control', 'no-store');
      return res.json({ site: await load() });
    },

    async update(req, res) {
      if (hasOperatorKey(req.body)) return fail(res, 400, 'INVALID_FILTER', 'Operator keys are not allowed');
      const parsed = siteUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        return fail(res, 400, 'VALIDATION_ERROR', 'Invalid request body', fieldErrors(parsed.error));
      }
      const { version, ...sections } = parsed.data;
      const current = await load();
      if (version !== current.meta.version) {
        return fail(res, 409, 'VERSION_CONFLICT', 'Content changed since it was loaded', {
          currentVersion: current.meta.version,
        });
      }
      // eslint-disable-next-line no-unused-vars
      const { meta, ...currentContent } = current;
      const next = { ...currentContent, ...sections };
      const check = siteContentSchema.safeParse(next); // defence in depth on the merged document
      if (!check.success) return fail(res, 400, 'VALIDATION_ERROR', 'Invalid request body', fieldErrors(check.error));
      try {
        const saved = await repos.site.save(check.data, version);
        return res.json({ site: saved });
      } catch (e) {
        if (e instanceof RepositoryError && e.code === 'VERSION_CONFLICT') {
          return fail(res, 409, 'VERSION_CONFLICT', 'Content changed since it was loaded');
        }
        throw e;
      }
    },
  };
}
