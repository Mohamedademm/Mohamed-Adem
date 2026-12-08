import { projectCreateSchema, projectUpdateSchema } from '../schemas/project.js';
import { slugSchema } from '../schemas/common.js';
import { RepositoryError } from '../repositories/index.js';

const fail = (res, status, code, message, details) =>
  res.status(status).json({ error: { code, message, ...(details ? { details } : {}) } });

/** True if any object key (deep) starts with "$" or contains "." (operator / path injection). */
export function hasOperatorKey(value, depth = 0) {
  if (value === null || typeof value !== 'object' || depth > 10) return false;
  return Object.entries(value).some(
    ([k, v]) => k.startsWith('$') || k.includes('.') || hasOperatorKey(v, depth + 1),
  );
}

const fieldErrors = (zerr) =>
  Object.fromEntries(zerr.issues.map((i) => [i.path.join('.') || '_', i.message]));

// Internal fields never leave the API in public responses.
const toPublic = (p) => {
  // eslint-disable-next-line no-unused-vars
  const { _id, __v, createdAt, updatedAt, ...rest } = p;
  return rest;
};
const toAdmin = (p) => {
  // eslint-disable-next-line no-unused-vars
  const { __v, ...rest } = p;
  return rest;
};

export function createProjectsController(repos) {
  const projects = repos.projects;

  const parseSlug = (req, res) => {
    const r = slugSchema.safeParse(req.params.slug);
    if (!r.success) {
      fail(res, 404, 'NOT_FOUND', 'Project not found');
      return null;
    }
    return r.data;
  };

  const parseBody = (schema, req, res) => {
    if (hasOperatorKey(req.body)) {
      fail(res, 400, 'INVALID_FILTER', 'Operator keys are not allowed');
      return null;
    }
    const r = schema.safeParse(req.body);
    if (!r.success) {
      fail(res, 400, 'VALIDATION_ERROR', 'Invalid request body', fieldErrors(r.error));
      return null;
    }
    return r.data;
  };

  return {
    async listAdmin(req, res) {
      if (Object.keys(req.query ?? {}).length > 0) {
        return fail(res, 400, 'INVALID_FILTER', 'Unknown query parameter');
      }
      const items = await projects.list({ includeDrafts: true });
      res.set('Cache-Control', 'no-store');
      return res.json({ items: items.map(toAdmin) });
    },

    async getAdmin(req, res) {
      const slug = parseSlug(req, res);
      if (slug === null) return undefined;
      const p = await projects.getBySlug(slug, { includeDrafts: true });
      if (!p) return fail(res, 404, 'NOT_FOUND', 'Project not found');
      res.set('Cache-Control', 'no-store');
      return res.json({ project: toAdmin(p) });
    },

    async list(req, res) {
      const q = req.query ?? {};
      const keys = Object.keys(q);
      if (keys.some((k) => k.startsWith('$') || k.includes('[') || k.includes('.'))) {
        return fail(res, 400, 'INVALID_FILTER', 'Operator keys are not allowed');
      }
      if (keys.some((k) => k !== 'tech')) {
        return fail(res, 400, 'INVALID_FILTER', 'Unknown query parameter');
      }
      let tech;
      if (q.tech !== undefined) {
        if (typeof q.tech !== 'string' || q.tech.length === 0 || q.tech.length > 40) {
          return fail(res, 400, 'INVALID_FILTER', 'tech must be a short string');
        }
        tech = q.tech;
      }
      const items = await projects.list({ tech, includeDrafts: false });
      return res.json({ items: items.map(toPublic) });
    },

    async get(req, res) {
      const slug = parseSlug(req, res);
      if (slug === null) return undefined;
      const p = await projects.getBySlug(slug);
      if (!p) return fail(res, 404, 'NOT_FOUND', 'Project not found');
      return res.json({ project: toPublic(p) });
    },

    async create(req, res) {
      const data = parseBody(projectCreateSchema, req, res);
      if (!data) return undefined;
      try {
        const p = await projects.create(data);
        return res.status(201).json({ project: toAdmin(p) });
      } catch (e) {
        if (e instanceof RepositoryError && e.code === 'DUPLICATE_SLUG') {
          return fail(res, 409, 'DUPLICATE_SLUG', 'A project with this slug already exists');
        }
        throw e;
      }
    },

    async update(req, res) {
      const slug = parseSlug(req, res);
      if (slug === null) return undefined;
      const data = parseBody(projectUpdateSchema, req, res);
      if (!data) return undefined;
      // Only fields actually sent (schema defaults must not overwrite stored values).
      const patch = Object.fromEntries(Object.entries(data).filter(([k]) => k in req.body));
      const p = await projects.update(slug, patch);
      if (!p) return fail(res, 404, 'NOT_FOUND', 'Project not found');
      return res.json({ project: toAdmin(p) });
    },

    async remove(req, res) {
      const slug = parseSlug(req, res);
      if (slug === null) return undefined;
      const ok = await projects.remove(slug);
      if (!ok) return fail(res, 404, 'NOT_FOUND', 'Project not found');
      return res.json({ ok: true });
    },
  };
}
