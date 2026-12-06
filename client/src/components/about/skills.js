// Competences : uniquement des technologies citees dans le profil de Mohamed (MongoDB, Express, React, Next.js,
// Node, JavaScript, PHP, Go) ou presentes dans la `stack` d'un des 9 projets du seed. Aucun niveau, aucune duree.
// Un test verifie chaque entree contre ces deux sources.
export const SKILL_GROUPS = Object.freeze([
  { id: 'front', labelKey: 'skills.front', items: ['JavaScript', 'TypeScript', 'React', 'Next.js'] },
  { id: 'back', labelKey: 'skills.back', items: ['Node.js', 'Express', 'PHP', 'Go', 'Socket.io'] },
  { id: 'data', labelKey: 'skills.data', items: ['MongoDB', 'PostgreSQL', 'Prisma'] },
  { id: 'tools', labelKey: 'skills.tools', items: ['Vite', 'JWT', 'Zod', 'GitHub Actions'] },
  { id: 'mobile', labelKey: 'skills.mobile', items: ['Flutter', 'ESP32', 'MQTT', 'MediaPipe', 'Wokwi'] },
]);

/** Technologies nommees dans le profil (liste fournie par Mohamed). */
export const KNOWN_PROFILE_TECHS = Object.freeze([
  'MongoDB',
  'Express',
  'React',
  'Next.js',
  'Node.js',
  'JavaScript',
  'PHP',
  'Go',
]);
