// Registre des contenus provisoires. Tout texte provisoire affiche sur le site DOIT etre declare ici
// (id = "<page>.<cle>"). Un test echoue si un texte provisoire (cle de locale "provisional.*" ou
// <Provisional id="..."/> / isProvisional('...')) n'est pas declare, ou si une entree est orpheline.
// `needs` = ce que Mohamed doit fournir.
export const PROVISIONAL_PAGES = Object.freeze(['home', 'about', 'projects', 'contact']);

export const PROVISIONAL = Object.freeze([
  { id: 'home.intro', page: 'home', needs: "Texte d'accroche / presentation personnelle de l'accueil." },
  { id: 'about.bio', page: 'about', needs: 'Biographie (quelques phrases a la premiere personne).' },
  { id: 'about.photo', page: 'about', needs: 'Photo de profil (fichier image et texte alternatif).' },
  { id: 'about.education', page: 'about', needs: 'Formation : diplomes, etablissements, annees.' },
  { id: 'about.experience', page: 'about', needs: 'Experiences : postes, employeurs, periodes, missions.' },
  { id: 'about.journey', page: 'about', needs: 'Parcours : fil de ton histoire professionnelle.' },
  { id: 'about.cv', page: 'about', needs: 'Fichier CV (PDF) a telecharger.' },
  { id: 'projects.screenshots', page: 'projects', needs: "Captures d'ecran et/ou demos des projets." },
  { id: 'projects.placeholder', page: 'projects', needs: 'Remplacer les emplacements de visuels par les vraies captures (galerie des projets).' },
  { id: 'projects.toConfirm', page: 'projects', needs: 'Relire et confirmer les textes des projets marques toConfirm dans le seed.' },
  { id: 'contact.email', page: 'contact', needs: 'Adresse e-mail publique de contact.' },
]);

export const getProvisional = (id) => PROVISIONAL.find((e) => e.id === id);
export const isProvisional = (id) => getProvisional(id) !== undefined;
