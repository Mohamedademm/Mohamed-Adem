import { createHmac } from 'node:crypto';
import { ipKeyGenerator } from 'express-rate-limit';
import { messageIdSchema, messageInputSchema, messagePatchSchema } from '../schemas/message.js';

export const CONTACT_LIMIT = 3;
export const CONTACT_WINDOW_MS = 60 * 60 * 1000;

export const MAX_PAGE_SIZE = 100;
export const DEFAULT_PAGE_SIZE = 50;
const clampInt = (raw, min, max, fallback) => {
  const n = typeof raw === 'string' && /^[0-9]{1,9}$/.test(raw) ? Number(raw) : NaN;
  return Number.isNaN(n) ? fallback : Math.min(max, Math.max(min, n));
};

const fieldErrors = (error) => {
  const fields = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_';
    (fields[key] ??= []).push(issue.message);
  }
  return fields;
};

/**
 * Contact controller. Messages are only stored (no e-mail is ever sent).
 * The IP is never stored in clear: only an HMAC (keyed with JWT_SECRET).
 */
export function createContactController({ env, repos, now = () => Date.now() }) {
  // Dedicated key derived from JWT_SECRET (domain separation: not the JWT key itself).
  const ipKey = createHmac('sha256', env.JWT_SECRET).update('portfolio/contact/ip-hash/v1').digest();
  // IPv6 is grouped by /64 (one residential connection), IPv4 unchanged.
  const hashIp = (ip) => createHmac('sha256', ipKey).update(`ip:${ip ? ipKeyGenerator(ip, 64) : 'unknown'}`).digest('hex');

  // Serialise check+insert per IP so concurrent requests cannot exceed the limit.
  const tails = new Map();
  const serialised = (key, task) => {
    const prev = tails.get(key) ?? Promise.resolve();
    const run = prev.then(task, task);
    const tail = run.catch(() => {});
    tails.set(key, tail);
    tail.then(() => {
      if (tails.get(key) === tail) tails.delete(key);
    });
    return run;
  };

  const toMessage = (m) => ({
    id: String(m._id),
    name: m.name,
    email: m.email,
    subject: m.subject,
    body: m.body,
    read: Boolean(m.read),
    createdAt: m.createdAt,
  });
  const notFound = (res) =>
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Message not found' } });
  // Malformed ids answer exactly like unknown ones (no format oracle).
  const parseId = (req) => {
    const r = messageIdSchema.safeParse(req.params.id);
    return r.success ? r.data : null;
  };

  return {
    async submit(req, res) {
      const raw = req.body;
      // Honeypot: bots fill the hidden field. Fake success, store nothing.
      if (raw && typeof raw === 'object' && typeof raw.website === 'string' && raw.website.trim() !== '') {
        return res.status(201).json({ ok: true });
      }
      const parsed = messageInputSchema.safeParse(raw);
      if (!parsed.success) {
        return res.status(400).json({
          error: { code: 'VALIDATION_ERROR', message: 'Invalid message', fields: fieldErrors(parsed.error) },
        });
      }
      const { name, email, subject, body } = parsed.data;
      const ipHash = hashIp(req.ip);

      const stored = await serialised(ipHash, async () => {
        const since = new Date(now() - CONTACT_WINDOW_MS);
        if ((await repos.messages.countSince(ipHash, since)) >= CONTACT_LIMIT) return false;
        await repos.messages.create({ name, email, subject, body, ipHash });
        return true;
      });
      if (!stored) {
        res.set('Retry-After', String(CONTACT_WINDOW_MS / 1000));
        return res
          .status(429)
          .json({ error: { code: 'RATE_LIMITED', message: 'Too many messages, try again later' } });
      }
      return res.status(201).json({ ok: true });
    },

    async list(req, res) {
      const limit = clampInt(req.query?.limit, 1, MAX_PAGE_SIZE, DEFAULT_PAGE_SIZE);
      const page = clampInt(req.query?.page, 1, 1_000_000, 1);
      const [items, total, unread] = await Promise.all([
        repos.messages.list({ skip: (page - 1) * limit, limit }),
        repos.messages.count(),
        repos.messages.countUnread(),
      ]);
      res.set('Cache-Control', 'no-store');
      res.json({ page, limit, total, unread, messages: items.map(toMessage) });
    },

    async get(req, res) {
      const id = parseId(req);
      const m = id === null ? null : await repos.messages.getById(id);
      if (!m) return notFound(res);
      res.set('Cache-Control', 'no-store');
      return res.json({ message: toMessage(m) });
    },

    async patch(req, res) {
      const id = parseId(req);
      if (id === null) return notFound(res);
      const parsed = messagePatchSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: { code: 'VALIDATION_ERROR', message: 'Invalid request body', fields: fieldErrors(parsed.error) },
        });
      }
      const m = await repos.messages.setRead(id, parsed.data.read);
      if (!m) return notFound(res);
      res.set('Cache-Control', 'no-store');
      return res.json({ message: toMessage(m) });
    },

    async remove(req, res) {
      const id = parseId(req);
      const ok = id === null ? false : await repos.messages.remove(id);
      if (!ok) return notFound(res);
      return res.json({ ok: true });
    },
  };
}
