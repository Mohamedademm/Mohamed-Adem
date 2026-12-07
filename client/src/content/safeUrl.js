/** Ne laisse passer que les URL absolues http(s) : renvoie l'URL (nettoyee des espaces) ou null.
 *  Bloque javascript:, data:, vbscript:, file:, URL relatives et valeurs non texte. */
export function safeHttpUrl(value) {
  if (typeof value !== 'string') return null;
  const s = value.trim();
  if (!s) return null;
  try {
    const { protocol } = new URL(s);
    return protocol === 'http:' || protocol === 'https:' ? s : null;
  } catch {
    return null;
  }
}
