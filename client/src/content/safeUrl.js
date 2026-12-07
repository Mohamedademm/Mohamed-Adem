/** Ne laisse passer que les URL absolues http(s) sans identifiants embarques et avec un hote :
 *  renvoie l'URL NORMALISEE (new URL(...).href) ou null.
 *  Bloque javascript:, data:, vbscript:, file:, URL relatives, //hote, user:pw@hote et valeurs non texte. */
export function safeHttpUrl(value) {
  if (typeof value !== 'string') return null;
  const s = value.trim();
  if (!s) return null;
  try {
    const u = new URL(s);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    if (!u.hostname || u.username || u.password) return null;
    return u.href;
  } catch {
    return null;
  }
}
