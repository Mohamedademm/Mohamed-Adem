import { createHash } from 'node:crypto';
import { MAX_PDF_BYTES, cvIdSchema, validatePdfBytes } from '../schemas/cv.js';
import { siteSeed } from '../seed/site.seed.js';

const fail = (res, status, code, message) => res.status(status).json({ error: { code, message } });

const publicMeta = (m) => ({ size: m.size, sha256: m.sha256, publishedAt: m.publishedAt });
const adminMeta = (m) => ({
  id: m.id,
  status: m.status,
  sha256: m.sha256,
  size: m.size,
  uploadedAt: m.uploadedAt,
  publishedAt: m.publishedAt,
});

/** `CV-<slug>.pdf`: ASCII [a-z0-9-] only, derived from the profile name (never from client input). */
export function cvFileName(name) {
  const slug = String(typeof name === 'string' ? name : '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return slug ? `CV-${slug}.pdf` : 'CV.pdf';
}

export function createCvController(repos, { audit = () => {} } = {}) {
  const profileName = async () => (await repos.site.get())?.profile?.name ?? siteSeed.profile?.name;

  const send = async (res, meta, bytes, { disposition, cache, download }) => {
    const filename = cvFileName(await profileName());
    res.set({
      'Content-Type': 'application/pdf',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Content-Disposition': `${download ? 'attachment' : disposition}; filename="${filename}"`,
      'Cache-Control': cache,
      ETag: `"${meta.sha256}"`,
    });
    return res.send(bytes); // Express answers 304 on a matching If-None-Match
  };

  const loadId = (req, res) => {
    const id = cvIdSchema.safeParse(req.params.id);
    if (!id.success) {
      fail(res, 404, 'NOT_FOUND', 'CV not found');
      return null;
    }
    return id.data;
  };

  return {
    async getPublicMeta(_req, res) {
      const cv = await repos.cv.getPublished();
      if (!cv) return fail(res, 404, 'NOT_FOUND', 'No CV published');
      res.set('Cache-Control', 'no-cache');
      return res.json({ cv: publicMeta(cv) });
    },

    async getPublicFile(req, res) {
      const cv = await repos.cv.getPublished();
      const bytes = cv && (await repos.cv.getBytes(cv.id));
      if (!bytes) return fail(res, 404, 'NOT_FOUND', 'No CV published');
      return send(res, cv, bytes, {
        disposition: 'inline',
        cache: 'public, max-age=300, must-revalidate',
        download: req.query.download === '1',
      });
    },

    async list(_req, res) {
      res.set('Cache-Control', 'no-store');
      return res.json({ items: (await repos.cv.list()).map(adminMeta) });
    },

    async getAdminFile(req, res) {
      const id = loadId(req, res);
      if (!id) return undefined;
      const cv = await repos.cv.getById(id);
      const bytes = cv && (await repos.cv.getBytes(id));
      if (!bytes) return fail(res, 404, 'NOT_FOUND', 'CV not found');
      return send(res, cv, bytes, {
        disposition: 'inline',
        cache: 'private, no-store',
        download: req.query.download === '1',
      });
    },

    async upload(req, res) {
      const buf = req.body; // Buffer guaranteed by pdfUpload
      const check = validatePdfBytes(buf);
      if (!check.ok) {
        const status = check.code === 'PAYLOAD_TOO_LARGE' ? 413 : 400;
        audit({ action: 'cv.upload.rejected', code: check.code, size: buf.length, actor: req.admin?.email });
        return fail(res, status, check.code, check.message);
      }
      if (buf.length > MAX_PDF_BYTES) return fail(res, 413, 'PAYLOAD_TOO_LARGE', 'File too large');
      const sha256 = createHash('sha256').update(buf).digest('hex');
      const published = await repos.cv.getPublished();
      if (published?.sha256 === sha256) {
        return res.status(200).json({ cv: adminMeta(published), duplicate: true });
      }
      const sameDraft = (await repos.cv.list()).find((c) => c.status === 'draft' && c.sha256 === sha256);
      if (sameDraft) return res.status(200).json({ cv: adminMeta(sameDraft), duplicate: true });
      const cv = await repos.cv.create({ sha256, size: buf.length, bytes: buf });
      audit({ action: 'cv.upload', id: cv.id, sha256: sha256.slice(0, 8), size: buf.length, actor: req.admin?.email });
      return res.status(201).json({ cv: adminMeta(cv) });
    },

    async publish(req, res) {
      const id = loadId(req, res);
      if (!id) return undefined;
      const cv = await repos.cv.publish(id);
      if (!cv) return fail(res, 404, 'NOT_FOUND', 'CV not found');
      audit({ action: 'cv.publish', id: cv.id, sha256: cv.sha256.slice(0, 8), actor: req.admin?.email });
      return res.json({ cv: adminMeta(cv) });
    },

    async remove(req, res) {
      const id = loadId(req, res);
      if (!id) return undefined;
      const cv = await repos.cv.getById(id);
      if (!cv) return fail(res, 404, 'NOT_FOUND', 'CV not found');
      if (cv.status === 'published') {
        return fail(res, 409, 'CV_PUBLISHED', 'Publish another version before deleting this one');
      }
      await repos.cv.remove(id);
      audit({ action: 'cv.delete', id, actor: req.admin?.email });
      return res.status(204).end();
    },
  };
}
