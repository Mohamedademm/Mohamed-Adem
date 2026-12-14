// Alias de compatibilite (T9.6) : le profil vient desormais du contenu du site (site.snapshot.json, genere depuis le seed
// serveur par scripts/gen-snapshot.mjs). Les composants dynamiques utilisent useSite() ; cet alias fige sert aux modules
// sans React (JSON-LD, tests) et aux composants non encore migres. Aucun e-mail, telephone ni diplome.
import snapshot from './site.snapshot.json';
import { selectSocial } from './site.js';

export const PROFILE = Object.freeze({
  name: snapshot.profile.name,
  headline: Object.freeze({ ...snapshot.profile.headline }),
  social: Object.freeze(selectSocial(snapshot).map((s) => Object.freeze({ id: s.id, label: s.label, url: s.url }))),
});
