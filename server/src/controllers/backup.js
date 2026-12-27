import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { backupImportSchema, hasForbiddenKey, BACKUP_FORMAT, BACKUP_FORMAT_VERSION } from '../schemas/backup.js';
import { projectCreateSchema } from '../schemas/project.js';
import { SECTION_NAMES, siteContentSchema } from '../schemas/site.js';
import { siteSeed } from '../seed/site.seed.js';
import { RepositoryError } from '../repositories/index.js';
import { createUploadLimiter } from '../middleware/uploadLimiter.js';

const TOKEN_TTL_MS = 10 * 60 * 1000;
const MESSAGES_CAP = 5000;

const fail = (res, status, code, message, details) =>
  res.status(status).json({ error: { code, message, ...(details ? { details } : {}) } });
const fieldErrors = (zerr) => Object.fromEntries(zerr.issues.map((i) => [i.path.join('.') || '_', i.message]));

/** Key-order independent JSON, so equal documents compare equal. */
function canonical(v) {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v) ?? 'null';
}

/** Drops storage internals (ids, timestamps) so exports are portable and comparable. */
function cleanProject(p) {
  // eslint-disable-next-line no-unused-vars
  const { _id, __v, createdAt, updatedAt, ...rest } = p;
  const strip = (v) => {
    if (Array.isArray(v)) return v.map(strip);
    if (v && typeof v === 'object') {
      return Object.fromEntries(
        Object.entries(v)
          .filter(([k]) => k !== '_id')
          .map(([k, x]) => [k, strip(x)]),
      );
    }
    return v;
  };
  return strip(JSON.parse(JSON.stringify(rest)));
}

/** Stored project -> the shape the import schema yields (defaults applied), for diffing. */
const normalizeProject = (p) => {
  const r = projectCreateSchema.safeParse(cleanProject(p));
  return r.success ? r.data : cleanProject(p);
};

export function computeDiff(currentSite, currentProjects, nextSite, nextProjects) {
  const site = SECTION_NAMES.concat('toConfirm').filter(
    (k) => canonical(currentSite[k] ?? null) !== canonical(nextSite[k] ?? null),
  );
  const cur = new Map(currentProjects.map((p) => [p.slug, canonical(normalizeProject(p))]));
  const next = new Map(nextProjects.map((p) => [p.slug, canonical(p)]));
  return {
    site,
    projects: {
      added: [...next.keys()].filter((s) => !cur.has(s)),
      changed: [...next.keys()].filter((s) => cur.has(s) && cur.get(s) !== next.get(s)),
      removed: [...cur.keys()].filter((s) => !next.has(s)),
    },
  };
}

const isEmptyDiff = (d) =>
  d.site.length === 0 && d.projects.added.length + d.projects.changed.length + d.projects.removed.length === 0;

/** Fingerprint of the live state: site content + version AND every project (drafts included). */
export function stateFingerprint(site, projects) {
  const list = projects.map(normalizeProject).sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  return createHash('sha256')
    .update(canonical({ site: site.content, version: site.version, projects: list }))
    .digest('hex');
}

export function createBackupController(
  repos,
  { env, audit = () => {}, now = () => Date.now(), importLimit = 30, importWindowMs = 15 * 60 * 1000 } = {},
) {
  const loadSite = async () => {
    const stored = await repos.site.get();
    if (stored) return stored;
    return { ...structuredClone(siteSeed), meta: { updatedAt: null, version: 0 } };
  };
  const split = (doc) => {
    const { meta, ...content } = doc;
    return { content: JSON.parse(JSON.stringify(content)), version: meta.version };
  };

  // Confirmation token `exp.state.mac`: HMAC bound to the exact payload, the fingerprint of the state (site AND projects) seen by the dry run, and an expiry.
  const sign = (exp, state, payloadHash) =>
    createHmac('sha256', env.JWT_SECRET).update(`import|${exp}|${state}|${payloadHash}`).digest('hex');
  const makeToken = (payloadHash, state) => {
    const exp = now() + TOKEN_TTL_MS;
    return `${exp}.${state}.${sign(exp, state, payloadHash)}`;
  };
  /** Returns the state fingerprint the dry run saw, or null if the token is not valid for this payload. */
  const readToken = (token, payloadHash) => {
    if (typeof token !== 'string' || token.length > 200) return null;
    const [expStr, state, mac] = token.split('.');
    const exp = Number(expStr);
    if (!Number.isInteger(exp) || exp < now() || !/^[0-9a-f]{64}$/.test(state ?? '') || typeof mac !== 'string') {
      return null;
    }
    const x = Buffer.from(mac);
    const y = Buffer.from(sign(exp, state, payloadHash));
    return x.length === y.length && timingSafeEqual(x, y) ? state : null;
  };
  // Own rate limit for imports: per IP AND per admin account.
  const limiters = createUploadLimiter({ limit: importLimit, windowMs: importWindowMs });
  const limited = (req, res, next) => limiters[0](req, res, (e) => (e ? next(e) : limiters[1](req, res, next)));

  return {
    async export(req, res) {
      const withMessages = req.query.messages === '1';
      const { content, version } = split(await loadSite());
      const projects = (await repos.projects.list({ includeDrafts: true })).map(cleanProject);
      const body = {
        format: BACKUP_FORMAT,
        formatVersion: BACKUP_FORMAT_VERSION,
        exportedAt: new Date(now()).toISOString(),
        siteVersion: version,
        site: content,
        projects,
      };
      if (withMessages) {
        const rows = await repos.messages.list({ skip: 0, limit: MESSAGES_CAP });
        body.warning = 'Contains personal data of third parties (visitor messages). Store securely; never publish.';
        body.messages = rows.map((m) => ({
          name: m.name,
          email: m.email,
          subject: m.subject,
          body: m.body,
          read: Boolean(m.read),
          createdAt: m.createdAt,
        }));
      }
      audit({ action: 'backup.export', messages: withMessages });
      res.set('Cache-Control', 'no-store');
      res.set('Content-Disposition', `attachment; filename="portfolio-export-${body.exportedAt.slice(0, 10)}.json"`);
      return res.json(body);
    },

    import(req, res, next) {
      limited(req, res, (e) => (e ? next(e) : importHandler(req, res).catch(next)));
    },
  };

  async function importHandler(req, res) {
      const dry = req.query.dryRun;
      if (dry !== '1' && dry !== '0') return fail(res, 400, 'BAD_REQUEST', 'dryRun must be 1 or 0');
      const raw = req.body;
      if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
        return fail(res, 400, 'VALIDATION_ERROR', 'Invalid request body');
      }
      // Messages in a file are never imported: drop them before validation, report how many.
      const { messages, ...rest } = raw;
      const ignoredMessages = Array.isArray(messages) ? messages.length : 0;
      const { warning, ...candidate } = rest; // eslint-disable-line no-unused-vars
      if (hasForbiddenKey(candidate)) return fail(res, 400, 'INVALID_FILTER', 'Operator keys are not allowed');
      const parsed = backupImportSchema.safeParse(candidate);
      if (!parsed.success) {
        return fail(res, 400, 'VALIDATION_ERROR', 'Invalid request body', fieldErrors(parsed.error));
      }
      const allowEmpty = req.query.allowEmptyProjects === '1';
      const { site: nextSite, projects: nextProjects } = parsed.data;
      const check = siteContentSchema.safeParse(nextSite); // defence in depth
      if (!check.success) return fail(res, 400, 'VALIDATION_ERROR', 'Invalid request body', fieldErrors(check.error));

      const current = split(await loadSite());
      const currentProjects = await repos.projects.list({ includeDrafts: true });
      const diff = computeDiff(current.content, currentProjects, nextSite, nextProjects);
      const state = stateFingerprint(current, currentProjects);
      const payloadHash = createHash('sha256')
        .update(canonical({ site: nextSite, projects: nextProjects, allowEmptyProjects: allowEmpty }))
        .digest('hex');

      // An empty project list would delete everything: only with an explicit flag bound to the confirmation token.
      const emptyRefused = nextProjects.length === 0 && currentProjects.length > 0 && !allowEmpty;
      const emptyFail = () =>
        fail(res, 400, 'EMPTY_PROJECTS', 'Import would delete all projects; confirm with allowEmptyProjects=1');

      if (dry === '1') {
        if (emptyRefused) return emptyFail();
        audit({ action: 'backup.import.dry-run', changes: !isEmptyDiff(diff) });
        res.set('Cache-Control', 'no-store');
        return res.json({
          dryRun: true,
          diff,
          ignoredMessages,
          token: makeToken(payloadHash, state),
          expiresInSeconds: TOKEN_TTL_MS / 1000,
        });
      }

      const token = req.get('x-import-token');
      if (token === undefined) {
        return fail(res, 428, 'CONFIRMATION_REQUIRED', 'Run the import with dryRun=1 first and send its token');
      }
      const seen = readToken(token, payloadHash);
      if (seen === null) {
        return fail(res, 403, 'CONFIRMATION_INVALID', 'Confirmation token invalid, expired or for other content');
      }
      if (seen !== state) return fail(res, 409, 'VERSION_CONFLICT', 'Content changed since the dry run');
      if (emptyRefused) return emptyFail();
      let projectsWritten = false;
      try {
        // Everything is validated. Projects first (single bulk write), then the site (compare-and-set on its version);
        // if the site write fails, the previous projects are restored so the import is all-or-nothing.
        if (diff.projects.added.length + diff.projects.changed.length + diff.projects.removed.length) {
          // Flag first: an ordered bulk write without a transaction can fail half-way and must be restored too.
          projectsWritten = true;
          await repos.projects.replaceAll(nextProjects);
        }
        if (diff.site.length) await repos.site.save(nextSite, current.version);
      } catch (e) {
        if (projectsWritten) {
          await repos.projects.replaceAll(currentProjects.map(cleanProject)).catch((rollbackError) => {
            // Projects and site are now inconsistent. Only the error class is recorded: messages may carry data or URIs.
            audit({ action: 'backup.import.rollback-failed', error: rollbackError?.name ?? 'Error' });
            console.error(`[backup] import rollback failed: ${rollbackError?.name ?? 'Error'}`);
          });
        }
        if (e instanceof RepositoryError && e.code === 'VERSION_CONFLICT') {
          return fail(res, 409, 'VERSION_CONFLICT', 'Content changed since the dry run');
        }
        throw e;
      }
      audit({ action: 'backup.import.apply', sections: diff.site.length, projects: nextProjects.length });
      res.set('Cache-Control', 'no-store');
      return res.json({ applied: true, diff });
  }
}
