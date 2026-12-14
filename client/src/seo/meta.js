// Titres et descriptions par route (uniques, bilingues). Faits connus uniquement : aucun diplome, employeur, chiffre ni e-mail.
const NAME = 'BEN AMARA Mohamed';
const STACK = 'MongoDB, Express, React, Next.js, Node';

export const META = Object.freeze({
  root: {
    fr: { title: `${NAME} · Portfolio`, description: `Portfolio de ${NAME} : choisissez la langue, Français ou English.` },
    en: { title: `${NAME} · Portfolio (language)`, description: `Portfolio of ${NAME}: choose your language, Français or English.` },
  },
  home: {
    fr: { title: `${NAME} · Développeur full stack MERN`, description: `Portfolio de ${NAME}, développeur full stack MERN (${STACK}) : sites web, applications et projets réalisés.` },
    en: { title: `${NAME} · MERN full stack developer`, description: `Portfolio of ${NAME}, MERN full stack developer (${STACK}): websites, applications and selected projects.` },
  },
  about: {
    fr: { title: `À propos · ${NAME}`, description: `Compétences de ${NAME} : MongoDB, Express, React, Next.js, Node, JavaScript, PHP et Go.` },
    en: { title: `About · ${NAME}`, description: `Skills of ${NAME}: MongoDB, Express, React, Next.js, Node, JavaScript, PHP and Go.` },
  },
  projects: {
    fr: { title: `Projets · ${NAME}`, description: `Les projets de ${NAME} : sites web, applications et objets connectés, filtrables par technologie.` },
    en: { title: `Projects · ${NAME}`, description: `Projects by ${NAME}: websites, applications and connected devices, filterable by technology.` },
  },
  contact: {
    fr: { title: `Contact · ${NAME}`, description: `Contacter ${NAME} via le formulaire ou ses profils GitHub, LinkedIn et Instagram.` },
    en: { title: `Contact · ${NAME}`, description: `Get in touch with ${NAME} through the form or the GitHub, LinkedIn and Instagram profiles.` },
  },
  resume: {
    fr: { title: `Résumé · ${NAME}`, description: `Le CV de ${NAME}, développeur full stack MERN : consultation en ligne et téléchargement au format PDF.` },
    en: { title: `Resume · ${NAME}`, description: `The resume of ${NAME}, MERN full stack developer: read it online or download it as a PDF.` },
  },
  notFound: {
    fr: { title: `Page introuvable · ${NAME}`, description: 'Cette page n’existe pas ou a été déplacée.' },
    en: { title: `Page not found · ${NAME}`, description: 'This page does not exist or has been moved.' },
  },
  design: {
    fr: { title: `Design system · ${NAME}`, description: 'Page de démonstration technique du design system.' },
    en: { title: `Design system · ${NAME}`, description: 'Technical demo page of the design system.' },
  },
});

/** Titre/description d'une page projet, a partir des donnees du projet. */
export function projectMeta(project, lang) {
  return { title: `${project.title[lang]} · ${NAME}`, description: project.summary?.[lang] ?? project.title[lang] };
}
