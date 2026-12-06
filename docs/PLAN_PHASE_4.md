# PLAN PHASE 4 - Pages publiques avec textes provisoires

Auteur : Boss. Date : 2026-12-06. Aucun code dans ce document. Rien n'est commite sans demande de l'humain.

## Regles contenu (toutes taches)
- Aucun fait invente : pas de diplome, employeur, chiffre, date, e-mail, telephone. Faits connus uniquement : BEN AMARA Mohamed, developpeur full stack MERN (MongoDB, Express, React, Next.js, Node), JS/PHP/Go, interet sites web et applications mobiles, GitHub Mohamedademm, LinkedIn mohamed-adem-20mt047147, Instagram adem.mohamed0, et les 9 projets de `server/src/seed/projects.seed.js`.
- Tout autre texte est provisoire : formulation neutre et honnete, declare dans `client/src/content/provisional.js` (cle, page, description de ce que Mohamed doit fournir), badge discret "A completer" rendu uniquement si `import.meta.env.DEV`.
- Les projets du seed gardent leur drapeau `toConfirm` : affiche comme provisoire en DEV.
- Contact : le serveur exige l'en-tete `x-requested-with: portfolio` sur POST (csrf.js), champ piege `website` (honeypot) et champs `name, email, subject, body`. Aucun e-mail reel dans les tests.

## Contrats partages (fixes par T4.1, consommes par T4.2-T4.6)
- `useT(namespace)` retourne `t(key)` ; namespaces : `common, home, about, projects, contact`. Cle manquante : renvoie la cle et echoue en test.
- `<Provisional id="..."/>` / `isProvisional(id)` : composant et utilitaire fournis par T4.1 (dans `client/src/content/`), les pages ne font que l'appeler.
- `getProjects()` / `getProject(slug)` : API puis repli snapshot.

## Ordre et parallelisme
T4.1 (seule, d'abord) -> T4.2 || T4.3 || T4.4 (parallele, perimetres disjoints) -> T4.5 (SEO, apres T4.2-T4.4) -> T4.6 (tests de parcours, apres T4.5) -> verdict Boss.

## T4.1 - Socle (dev)
Fichiers exclusifs :
- `client/src/i18n/` (I18nContext, useT, persistance localStorage, `document.documentElement.lang`, LanguageToggle)
- `client/src/locales/{common,home,about,projects,contact}.{fr,en}.js` (10 fichiers ; une tache = un proprietaire par fichier ; T4.1 cree les squelettes avec les cles du layout, puis chaque tache de page ajoute ses cles dans SON fichier : home/about -> T4.2, projects -> T4.3, contact -> T4.4, common -> T4.1)
- `client/src/api/client.js`, `client/src/content/projects.snapshot.json`, `scripts/gen-snapshot.mjs` (genere depuis le seed), `client/src/content/provisional.js`, `client/src/content/Provisional.jsx`
- `client/src/App.jsx`, `client/src/main.jsx`, `client/src/layout/` (Layout : Nav + Footer + Starfield), `client/src/pages/{Home,About,Projects,ProjectDetail,Contact,NotFound}.jsx` en squelettes (reprises ensuite par leurs taches)
- Tests : `client/src/i18n/*.test.jsx`, `client/src/api/client.test.js`, `client/src/content/provisional.test.js`, `client/src/App.test.jsx`

Routes : `/, /about, /projects, /projects/:slug, /contact, /design` (lazy), `*` -> 404.
Dependances : aucune.
Criteres d'acceptation :
1. FR par defaut, bascule EN sans rechargement, choix persiste, `<html lang>` suit la langue.
2. Fichiers fr et en ont exactement les memes cles (test de parite par page).
3. Client API : succes -> donnees API ; reseau en echec ou reponse non-OK -> snapshot ; corps verifie (forme `slug,title.{fr,en}`), pas seulement le statut.
4. Snapshot regenere par script ; test echoue si le snapshot differe du seed (9 projets, memes slugs).
5. Chaque route rend une page avec un seul `h1` ; Layout present sur toutes ; `/design` et 404 inclus.
6. TEST BADGE/PROVISOIRE : test qui parcourt les fichiers de locales et les pages, et echoue si un texte marque provisoire n'est pas declare dans `provisional.js` (et inversement : entree orpheline). Badge absent quand `import.meta.env.DEV` est faux (test avec `vi.stubEnv`).
Tests rouges sans correctif : "parite des cles fr/en" (supprimer une cle en), "repli snapshot si fetch rejette" (retirer le catch), "snapshot egal au seed" (modifier le seed), "texte provisoire non declare" (retirer une entree de provisional.js), "html lang suit la langue".

## T4.2 - Accueil + A propos (design)
Fichiers exclusifs : `client/src/pages/Home.jsx`, `client/src/pages/About.jsx`, `client/src/components/home/**`, `client/src/components/about/**`, `client/src/locales/{home,about}.{fr,en}.js`, `client/src/pages/{Home,About}.test.jsx`.
Dependances : T4.1.
Contenu : Accueil (hero nom + titre + CTA vers /projects et /contact, apercu de 3 projets reels depuis `getProjects`, liens GitHub/LinkedIn/Instagram). A propos : competences = uniquement les technos connues (MongoDB, Express, React, Next.js, Node, JS, PHP, Go), parcours/formation/experiences = blocs provisoires sans date ni employeur, bio provisoire, photo = emplacement reserve.
Criteres : un `h1` par page, hierarchie de titres, contrastes AA, `prefers-reduced-motion` respecte, aucun fait hors liste, chaque bloc provisoire declare dans `provisional.js` (cles pour bio, photo, formation, experiences, parcours, CV).
Tests rouges : "Home affiche 3 projets issus du snapshot" (vider la liste), "A propos n'affiche aucune annee ni nom d'employeur" (garde-fou regex sur les textes provisoires), "liens sociaux pointent vers les bons profils" (changer une URL).

## T4.3 - Projets liste + detail (design)
Fichiers exclusifs : `client/src/pages/Projects.jsx`, `client/src/pages/ProjectDetail.jsx`, `client/src/components/projects/**`, `client/src/locales/projects.{fr,en}.js`, tests associes.
Dependances : T4.1.
Contenu : liste en bento, filtres par techno (boutons `aria-pressed`, etat dans l'URL `?tech=`), detail par slug (galerie, demo, stack, liens GitHub), slug inconnu -> NotFound, projets `toConfirm` signales en DEV, captures absentes -> placeholder declare provisoire.
Criteres : filtre combine correctement, aucun filtre = 9 projets, etat vide accessible (`role=status`), liens externes `rel="noopener noreferrer"`, images avec `alt`, navigation clavier complete.
Tests rouges : "filtre React ne garde que les projets React" (neutraliser le filtre), "9 projets sans filtre", "slug inconnu -> 404", "liens externes avec noopener".

## T4.4 - Contact (dev)
Fichiers exclusifs : `client/src/pages/Contact.jsx`, `client/src/components/contact/**`, `client/src/api/contact.js`, `client/src/locales/contact.{fr,en}.js`, tests associes.
Dependances : T4.1.
Contenu : formulaire name/email/subject/body, labels lies, erreurs `aria-describedby` + `aria-live`, honeypot `website` masque (hors tab, `aria-hidden`, `autocomplete=off`), etats idle/envoi/succes/erreur/limite (429), bouton desactive pendant l'envoi, POST `/api/contact` avec `x-requested-with: portfolio` et `Content-Type: application/json`, erreurs de champs du serveur (`error.fields`) affichees. Pas d'adresse e-mail publique inventee : bloc "coordonnees" = liens sociaux connus + entree provisoire pour l'e-mail.
Criteres : corps envoye verifie (champs exacts, en-tete CSRF), succes vide le formulaire, echec reseau affiche un message sans perdre la saisie, aucun secret dans le client.
Tests rouges : "envoie l'en-tete x-requested-with" (retirer l'en-tete), "honeypot rempli n'est pas expose a la lecture d'ecran et reste vide par defaut", "erreur 400 affiche les messages de champ", "429 affiche le message de limite", "echec reseau conserve la saisie". Adresses de test en `@example.invalid`.

## T4.5 - SEO (seo)
Fichiers exclusifs : `client/src/seo/Seo.jsx`, `client/src/seo/jsonld.js`, `client/public/robots.txt`, `client/public/sitemap.xml` (genere), `scripts/gen-sitemap.mjs`, `client/src/pages/NotFound.jsx` (page 404 finale), tests `client/src/seo/*.test.jsx`. Les pages existantes ne sont modifiees que pour inserer `<Seo/>` (une ligne, accord T4.2-T4.4 acquis car sequentiel).
Dependances : T4.2, T4.3, T4.4 livrees et verdictees.
Contenu : title, description, canonical, Open Graph, `hreflang` fr/en/x-default, JSON-LD Person (faits connus + sameAs des 3 profils) et CreativeWork par projet, 404 en `noindex`, sitemap a partir du snapshot (9 pages projets + pages statiques), `robots.txt` sans Disallow inutile et pointant le sitemap. URL de base lue depuis une variable (`VITE_SITE_URL`), jamais en dur ; si absente, pas de canonical faux (provisoire declare).
Criteres : JSON-LD parseable et sans champ invente (pas de jobTitle faux, pas d'e-mail), canonical coherent avec la langue, sitemap contient 9 slugs, titres uniques par page.
Tests rouges : "JSON-LD Person ne contient que des faits connus", "sitemap a 9 projets egaux au snapshot", "404 noindex", "hreflang present sur chaque route", "title unique par route".

## T4.6 - Tests de parcours (dev)
Fichiers exclusifs : `client/src/e2e/*.journey.test.jsx` (nouveau dossier, aucun fichier de production). Aucune modification des sources : si un defaut est trouve, il est remonte a Boss, pas corrige ici.
Dependances : T4.5.
Parcours : navigation entre toutes les routes via Nav, bascule FR/EN sur chaque page (texte, `lang`, persistance), filtres de projets puis detail puis retour, API injoignable -> snapshot, soumission du formulaire avec `fetch` mocke (succes, 400, 429, reseau), 404, test de garde "tout texte provisoire est declare".
Criteres : `fetch` mocke uniquement, aucun appel reseau reel, aucun e-mail reel, suites deterministes (3 executions identiques).
Tests rouges : demontres en cassant volontairement un element de chaque parcours (clef i18n, filtre, en-tete CSRF) puis restauration verifiee par `cmp`.

## Verdict Boss (fin de phase)
Relecture securite continue des taches ; code-review + design-critique/accessibility-audit ; rejouer `npm test` (client et serveur) et `vite build` soi-meme ; verifier les corps de reponse ; chercher fichiers hors perimetre (`git status`) ; preuve rouge/vert en citant les noms de tests ; grep des textes pour faits inventes. Verdict ecrit dans `docs/VERDICT_PHASE_4.md` (PASS ou FAIL, au moins une amelioration). Non applique sans accord de l'humain.
