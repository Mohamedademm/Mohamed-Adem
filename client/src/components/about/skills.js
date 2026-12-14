// Repli (decision A6, a confirmer par Mohamed) : tant que la base ne contient aucune competence, on affiche les
// technologies deja citees dans le profil et la stack des projets du depot. Aucun niveau, aucune duree.
const mk = (group, labels) => labels.map((label, order) => ({ id: label.toLowerCase().replace(/\W+/g, '-'), label, group, iconKey: '', order }));

export const FALLBACK_SKILLS = Object.freeze([
  ...mk('skill', ['JavaScript', 'TypeScript', 'React', 'Next.js', 'Node.js', 'Express', 'MongoDB', 'PostgreSQL', 'PHP', 'Go', 'Flutter']),
  ...mk('tool', ['Vite', 'Prisma', 'Socket.io', 'JWT', 'Zod', 'GitHub Actions', 'ESP32', 'MQTT']),
]);

const KEY = /^[\w-]+\.(png|jpe?g|webp|svg)$/i;
/** Cle de portrait -> chemin local sur ; toute autre valeur (chemin, URL, balise) est ignoree. */
export const portraitSrc = (key) => (typeof key === 'string' && KEY.test(key) ? `/images/${key}` : null);
