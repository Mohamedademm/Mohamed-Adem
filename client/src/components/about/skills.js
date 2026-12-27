const KEY = /^[\w-]+\.(png|jpe?g|webp|svg)$/i;
/** Cle de portrait -> chemin local sur ; toute autre valeur (chemin, URL, balise) est ignoree. */
export const portraitSrc = (key) => (typeof key === 'string' && KEY.test(key) ? `/images/${key}` : null);
