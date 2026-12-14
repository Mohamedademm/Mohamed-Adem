import { z } from 'zod';

export const MAX_PDF_BYTES = 5 * 1024 * 1024;

/** Ids are server generated (ObjectId hex or UUID): never anything else reaches a query. */
export const cvIdSchema = z.string().regex(/^[0-9a-fA-F-]{8,36}$/);

// Active-content markers (see PLAN_PHASE_9 T9.2). Long names: plain substring (strict).
// Short names (/JS, /AA): must end a PDF name, otherwise subset font names such as
// /AAAAAA+Arial would be rejected. Limit ASSUMED: hex-escaped names and compressed
// object streams are not seen; this is not an antivirus (serving headers are the real mitigation).
const LONG_MARKERS = ['/JavaScript', '/Launch', '/OpenAction', '/EmbeddedFile'];
const SHORT_MARKER = /\/(?:JS|AA)(?=[\s\0()<>[\]{}/%]|$)/;

/**
 * Pure structural check of an uploaded buffer.
 * @returns {{ok:true}|{ok:false,code:string,message:string}}
 */
export function validatePdfBytes(buf) {
  if (!Buffer.isBuffer(buf) || buf.length === 0) {
    return { ok: false, code: 'EMPTY_BODY', message: 'Empty request body' };
  }
  if (buf.length > MAX_PDF_BYTES) {
    return { ok: false, code: 'PAYLOAD_TOO_LARGE', message: 'File too large' };
  }
  if (buf.length < 5 || buf.subarray(0, 5).toString('latin1') !== '%PDF-') {
    return { ok: false, code: 'INVALID_PDF', message: 'Not a PDF file' };
  }
  const v = /^(\d)\.(\d)/.exec(buf.subarray(5, 8).toString('latin1'));
  const major = v ? Number(v[1]) : NaN;
  const minor = v ? Number(v[2]) : NaN;
  if (!v || major < 1 || major > 2 || (major === 2 && minor > 0)) {
    return { ok: false, code: 'INVALID_PDF', message: 'Unsupported PDF version' };
  }
  if (!buf.subarray(Math.max(0, buf.length - 1024)).toString('latin1').includes('%%EOF')) {
    return { ok: false, code: 'INVALID_PDF', message: 'Truncated PDF file' };
  }
  const text = buf.toString('latin1');
  if (LONG_MARKERS.some((m) => text.includes(m)) || SHORT_MARKER.test(text)) {
    return { ok: false, code: 'ACTIVE_CONTENT', message: 'PDF with active content is not accepted' };
  }
  return { ok: true };
}
