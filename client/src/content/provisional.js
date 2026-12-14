// Registre des contenus provisoires. Tout texte provisoire affiche sur le site DOIT etre declare ici
// (id = "<page>.<cle>"). Un test echoue si un texte provisoire (cle de locale "provisional.*" ou
// <Provisional id="..."/> / isProvisional('...')) n'est pas declare, ou si une entree est orpheline.
// `needs` = ce que Mohamed doit fournir.
export const PROVISIONAL_PAGES = Object.freeze(['home', 'about', 'projects', 'contact']);

export const PROVISIONAL = Object.freeze([
  { id: 'projects.screenshots', page: 'projects', needs: "Captures d'ecran et/ou demos des projets." },
  { id: 'projects.placeholder', page: 'projects', needs: 'Remplacer les emplacements de visuels par les vraies captures (galerie des projets).' },
  { id: 'projects.toConfirm', page: 'projects', needs: 'Relire et confirmer les textes des projets marques toConfirm dans le seed.' },
  { id: 'contact.email', page: 'contact', needs: 'Adresse e-mail publique de contact.' },
]);

export const getProvisional = (id) => PROVISIONAL.find((e) => e.id === id);
export const isProvisional = (id) => getProvisional(id) !== undefined;
