import express from 'express';
import { MAX_PDF_BYTES } from '../schemas/cv.js';

const fail = (res, status, code, message) => res.status(status).json({ error: { code, message } });

/**
 * Raw `application/pdf` body (no multipart, no client file name, no new dependency).
 * - Content-Type must be exactly application/pdf (415 otherwise, before reading anything).
 * - `inflate:false`: any Content-Encoding is refused (decompression bombs).
 * - Over the limit = 413. Sets req.body to a non-empty Buffer, else answers 400.
 * Structure checks (magic bytes...) live in schemas/cv.js (validatePdfBytes).
 */
export function pdfUpload({ limit = MAX_PDF_BYTES } = {}) {
  const raw = express.raw({ type: () => true, limit, inflate: false });
  return (req, res, next) => {
    const ct = (req.get('content-type') ?? '').trim().toLowerCase();
    if (ct !== 'application/pdf') {
      return fail(res, 415, 'UNSUPPORTED_MEDIA_TYPE', 'Content-Type must be application/pdf');
    }
    raw(req, res, (err) => {
      if (err) {
        if (err.status === 413) return fail(res, 413, 'PAYLOAD_TOO_LARGE', 'File too large');
        if (err.status === 415) return fail(res, 415, 'UNSUPPORTED_MEDIA_TYPE', 'Content-Encoding not supported');
        return fail(res, 400, 'INVALID_BODY', 'Invalid request body');
      }
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        return fail(res, 400, 'EMPTY_BODY', 'Empty request body');
      }
      return next();
    });
  };
}
