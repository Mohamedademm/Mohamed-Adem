# Verdict round 2 - Phase 4 (Boss)

## Constat et statuts
| Point | Statut | Preuve |
|---|---|---|
| CLS | CORRIGE | Mesure sur build prod (Chrome headless, reseau bride). 360 px : toutes les pages passent de 0,17-0,21 a 0,000. 1440 px : maximum avant 0,382 (/projects), apres 0,004. Les 3 tests de `client/src/styles/cls.test.js` sont rouges sans les correctifs (`App.jsx`, `base.css`, `ProjectCard.jsx`). Une revue independante retrouve un CLS de 0,0000 a 360 px et au plus 0,0043 a 1440 px. |
| `build:prod` sans ecriture | CORRIGE | Le test `build:prod ecrit l hote reel dans dist sans toucher aux fichiers suivis (client/public)` passe au rouge avec la mutation. La revue d'integrite constate que `git status` est identique apres `build:prod` et que `dist/sitemap.xml` contient l'hote reel. Sans `VITE_SITE_URL`, le script s'arrete avec le code 1 sans toucher au depot. |
| Liens 44 px | CORRIGE | `getBoundingClientRect` sur `h2 a` : 44 px pour 7 liens, 56 px pour 2 titres sur deux lignes. Le focus-visible est present. La revue confirme (2/2). |
| Durcissement URL | PARTIEL | `safeHttpUrl` normalise via `new URL().href` et refuse les identifiants embarques. 8 tests passent au rouge sous mutation (casse, `\t` et `\n`, `user:pw@`, galerie). Regression : `projects.test.jsx:143` attend `https://al-amin-nine.vercel.app` mais recoit `.../` avec le slash final (confirme 2/2), donc `npm test` client est rouge (246/247). |

## Verdict : FAIL (conditionnel)
`npm test` client est rouge. Le correctif attendu est mineur : adapter l'attendu du test (slash final) dans `projects.test.jsx`. Apres cela, et une fois la suite rejouee, le verdict passe a PASS. Le dossier mentionne 2 echecs pour le lot A, puis 1 seul a la revue : le premier a donc ete resolu entre-temps par le lot C.

## Restes
- Mettre a jour l'attendu de `projects.test.jsx:143`, puis rejouer la suite client complete.
- `Footer.jsx` n'applique pas `safeHttpUrl` directement. Il n'est protege que par le filtre de `profile.js`.
- Mettre a jour le test `client.test.js` si la forme normalisee change.
- Les processus `vite preview` et Chrome de la revue CLS sont peut-etre encore actifs. Le nettoyage a renvoye le code 255 et n'a pas ete verifie.

## Non prouve
- Un `build:prod` reel sur l'hote de production.
- Le CLS en mode sombre avec reduced-motion, et en navigation SPA.
- Le CLS avec l'API lancee (mesure faite avec le snapshot du seed).
- Le squelette pendant le chargement : accessibilite lue dans le code, non capturee dans le navigateur. Le test statique `cls.test.js` ne verifie que la presence de la classe `motion-reduce`.
- Le contraste de l'anneau de focus.
- Les fichiers du lot n'ont pas ete rejoues par Boss dans ce verdict : il s'appuie sur le dossier et les deux revues.

## Ameliorations proposees
1. Dans `safeUrl.js`, comparer `u.href` a la valeur d'origine pour les URL sans chemin, ou documenter la normalisation, afin que les tests ne dependent pas du slash final.
2. Ajouter un test CI : `build:prod` suivi de `git status --porcelain` doit etre vide.
3. Bloquer le chunk avec `Fetch.enable` dans une mesure CDP pour capturer le squelette et le CLS en SPA.
4. Appliquer `safeHttpUrl` directement dans `Footer.jsx` (defense en profondeur).

## Decisions pour Mohamed
1. Autoriser la correction du test `projects.test.jsx` (slash final accepte) : oui ou non ?
2. Faire le commit une fois la suite verte ? Rien n'est commite pour l'instant.
3. Faut-il mesurer le CLS avec l'API lancee en staging avant la mise en ligne ?
4. Valider les textes provisoires et `VITE_SITE_URL` avant le premier `build:prod` reel.
