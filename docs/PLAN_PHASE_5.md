# PLAN PHASE 5 - Panneau d'administration (Boss, 2026-12-07)

Regles communes : aucun npm install/add, aucune dependance native, pas de police telechargee, pas de commit/push sans demande, i18n admin par UN seul agent (T5.2), aucun e-mail reel ni secret dans les fichiers/tests, jamais la base de production. Chaque tache : tests rouges prouves (retrait du correctif, noms des tests cites, restauration, cmp), puis verdict Boss ecrit dans docs/VERDICT_PHASE_5.md (jamais le meme agent qui ecrit ne note). Revue securite continue + claude-security en fin de phase (local, jamais prod).

## Ordonnancement
Vague 1 (parallele) : T5.1 et T5.2. Vague 2 (parallele) : T5.3 (apres T5.2), T5.4 (apres T5.2 ET T5.1). Vague 3 : T5.5. Puis revue Boss : code-review, claude-security, design-critique/accessibility-audit sur T5.3/T5.4, pentest uniquement sur copie locale avec accord du proprietaire.

## T5.1 - Dev - lacunes API admin (server/ uniquement)
Fichiers exclusifs : server/src/{routes,controllers,schemas,repositories}/**, server/src/app.js (montage seulement), server/scripts/hash-password.js, server/.env.example, server/tests/** (nouveaux fichiers admin-*.test.js), documentation .env dans server/README ou docs/ENV.md.
Dependances : aucune.
Travail : GET /api/projects/admin (ou ?scope=admin) protege, incluant brouillons ; champs published/order/featured acceptes par Zod (create/update, strict, bornes) ; messages : GET /:id, PATCH /:id (read booleen uniquement), DELETE /:id, liste paginee protegee, tout en requireAdmin + csrf ; depots memory ET mongoose au meme contrat ; ids valides (ObjectId/format) sinon 400/404 sans fuite ; listes publiques excluent toujours les brouillons ; hash-password.js lit stdin sans echo ni ecriture, sortie = hash bcrypt seul, aucune dependance nouvelle (bcrypt deja present, sinon STOP et remonter).
Acceptation : 401 sans cookie, 403 sans en-tete CSRF sur chaque mutation ; GET public ne renvoie jamais un brouillon ; PATCH refuse tout champ autre que read (400) ; 404 corps JSON normalise ; suite serveur verte ; aucun secret dans git (repo-hygiene).
Tests rouges sans correctif : admin-projects (liste admin inclut brouillon, liste publique l'exclut, champs published/order/featured valides/rejetes), admin-messages (get id, patch lu/non lu, delete, 401/403, id invalide), hash-password (sortie bcrypt verifiable, rien ecrit sur disque, mot de passe jamais dans stdout), parite memory/mongoose (test de contrat sur le fake ; mongoose verifie par lecture + test de requete construite, non prouve contre une vraie base).

## T5.2 - Dev - socle admin (client/)
Fichiers exclusifs : client/src/api/admin.js (+test), client/src/admin/context/AuthContext.jsx, client/src/admin/components/{RequireAdmin,AdminLayout}.jsx (+tests), client/src/App.jsx (bloc /admin seul), client/src/locales/admin.fr.js, admin.en.js, enregistrement i18n, composant noindex (meta robots noindex,nofollow dans le layout admin).
Dependances : aucune (contrat API connu : /api/auth/{login,logout,me}).
Travail : api/admin.js avec credentials include, en-tete x-requested-with: portfolio sur toute mutation, erreurs normalisees {status, code, message} (jamais de corps brut), pas de token en localStorage ; AuthContext (me au chargement, login, logout qui vide l'etat et le cache, 401 en cours de session = deconnexion + redirection) ; RequireAdmin ; AdminLayout distinct sans Starfield ; routes /admin en React.lazy dans un chunk separe, aucune apparition dans sitemap/liens publics/Nav ; messages de login generiques.
Acceptation : build montre un chunk admin separe (cite) ; /admin absent de sitemap et du bundle d'entree ; noindex present ; sans session on est redirige vers /admin/login ; pas de localStorage/sessionStorage utilise ; parite de cles FR/EN verifiee par test.
Tests rouges : RequireAdmin (redirige sans session, rend avec session), AuthContext (logout vide l'etat, 401 expire la session), api/admin (en-tete CSRF sur POST/PUT/PATCH/DELETE, absent sur GET ; erreur normalisee ; credentials include), test de parite i18n, test sitemap sans /admin, test noindex.

## T5.3 - Design - Login, Dashboard, Messages (client/)
Fichiers exclusifs : client/src/admin/pages/{Login,Dashboard,Messages}/** (+tests, styles locaux). Aucune edition de locales (demander les cles a T5.2 via le plan : cles ajoutees par T5.2 en amont ; manque = remonter a Boss, ne pas editer).
Dependances : T5.2.
Travail : Login (erreur generique unique, champs labellises, autocomplete, pas de detail sur l'existence du compte) ; Dashboard (compteurs projets publies/brouillons, messages non lus, derniers messages) ; Messages : liste paginee (page en etat React, pas dans l'URL avec donnees perso), detail, lu/non lu, suppression avec dialogue de confirmation accessible (role=alertdialog, focus piege et restitue, Echap) ; contenu rendu en TEXTE seul ; liens externes via safeHttpUrl, mailto non construit a partir de contenu non valide.
Acceptation : zero dangerouslyDisableSanitization/dangerouslySetInnerHTML (grep cite) ; aucune donnee de message dans URL/localStorage ; navigation clavier complete ; contraste AA ; etats vide/chargement/erreur ; accessibility-audit et design-critique par Boss.
Tests rouges : message contenant <img onerror>/<script> rendu en texte litteral ; login echec = meme texte quel que soit le motif ; dialogue de suppression (focus, Echap, confirmer/annuler) ; lu/non lu appelle PATCH ; pagination.

## T5.4 - Design - Projets admin (client/)
Fichiers exclusifs : client/src/admin/pages/Projects/** (+tests, validation miroir client/src/admin/validation/project.js). Pas d'edition de locales ni de api/admin.js.
Dependances : T5.2 et T5.1.
Travail : liste (ordre, featured, publie/brouillon, actions) ; formulaire creation/edition FR+EN, validation miroir de server/src/schemas/project.js (memes bornes, test de parite de cas limites), medias/liens (URL via safeHttpUrl, http/https uniquement), previsualisation de la carte publique (composant Card existant, rendu texte), suppression confirmee (meme dialogue accessible que T5.3, reutilise sans le modifier), erreurs serveur 400 affichees par champ.
Acceptation : formulaire inaccessible sans session ; javascript:/data: refuses pour les liens ; slug immuable ou valide ; labels et erreurs associes (aria-describedby) ; aucun innerHTML.
Tests rouges : validation miroir (cas valides/invalides identiques a Zod), lien javascript: rejete, creation/edition envoient les bons corps, suppression exige confirmation, bascule publie/featured, previsualisation.

## T5.5 - Dev - integration bout en bout et README
Fichiers exclusifs : client/src/e2e/admin.integration.test.js (ou server/tests selon l'outillage existant), README.md section Administration.
Dependances : T5.1, T5.2, T5.3, T5.4.
Travail : api/admin.js reel contre buildServerApp avec depots fake et env de test (hash genere dans le test, mot de passe jetable, e-mail en .test/.invalid) : login, CSRF refuse sans en-tete (corps verifie), creation/edition/suppression de projet, message lu, logout puis acces refuse ; README : variables ADMIN_EMAIL/ADMIN_PASSWORD_HASH, usage de hash-password.js, rappel noindex, limites.
Acceptation : suite complete client+serveur verte rejouee par Boss ; corps de reponse verifies, pas seulement les codes ; aucun secret dans les fichiers.
Tests rouges : retirer l'en-tete CSRF de api/admin.js fait echouer le test 403 d'integration ; retirer requireAdmin d'une route fait echouer le test post-logout.

## Risques a surveiller par Boss
Tests qui passent par accident (mocks du fetch qui masquent le vrai CSRF), fichiers hors perimetre (App.jsx, locales), fuite de brouillons sur routes publiques, enumeration de compte au login, cookie sans httpOnly/SameSite en prod, XSS via messages, ReDoS/regex dans la validation miroir, JWT non invalide cote client au logout.
