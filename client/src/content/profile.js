// Faits publics connus uniquement (aucun e-mail, telephone, diplome ni employeur).
// Source de l'intitule : la bio du profil GitHub public de Mohamed ("Developpeur full stack MERN") ; fait confirme par
// le chef de projet. Il est repris dans les locales (home.lead, common footer.tagline) : un test garde la coherence.
// Les technologies de la page A propos sont celles de ses depots (section "utilise dans mes projets").
import { safeHttpUrl } from './safeUrl.js';

// Liens sociaux normalises et filtres des la definition (http(s) seulement, sans identifiants).
const SOCIAL = [
  { id: 'github', label: 'GitHub', url: 'https://github.com/Mohamedademm' },
  { id: 'linkedin', label: 'LinkedIn', url: 'https://www.linkedin.com/in/mohamed-adem-20mt047147' },
  { id: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/adem.mohamed0' },
]
  .map((s) => Object.freeze({ ...s, url: safeHttpUrl(s.url) }))
  .filter((s) => s.url !== null);

export const PROFILE = Object.freeze({
  name: 'BEN AMARA Mohamed',
  headline: Object.freeze({ fr: 'Développeur full stack MERN', en: 'MERN full stack developer' }),
  social: Object.freeze(SOCIAL),
});
