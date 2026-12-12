# VERDICT PHASE 7 - Audit securite et qualite (serveur, client, scripts, CI) et correctifs

Auteur : Boss. Date : 2026-12-11. Aucun commit, aucun git mutant, aucune production touchee.

## Constat
- Deux audits independants (serveur ; client/scripts/CI) sur copies hors repo. Constats confirmes par vote : S-01 a S-05, C1 a C8 (C7 = verifie propre).
- Un agent de correction a ecrit les correctifs et les tests ; Boss (autre agent) a relu le diff (`git diff`, 20 fichiers modifies + 3 nouveaux, 23 entrees `git status`).
- Residuels connus non re-signales : limiteur en memoire, D1-D9 de VERDICT_PHASE_6.

## Preuve
- Diff relu : `server/src/middleware/sessionState.js` (sv ET bt obligatoires) ; `server/src/config/env.js:20-40` (secret factice/faible refuse en production, NODE_ENV normalise donc fail-safe) ; `server/src/controllers/contact.js` et `accountThrottle.js` (`ipKeyGenerator(ip, 64)`) ; `server/src/seed/run.js` (garde development/test + URI locale, creation seule, `--overwrite`) ; `server/src/app.js` (4xx = `BAD_REQUEST` / "Bad request", plus d'echo zlib/Express) ; `ProjectGallery.jsx:11` (`m?.url ?? m?.src`) ; `scripts/build-prod.mjs:26` (`u.origin !== v`) ; `ci.yml` (persist-credentials false, timeout, concurrency, audit complet non bloquant) ; `.env.example` (NODE_ENV=production) ; docs/ENV.md et docs/SECURITE_HEBERGEMENT.md.
- Rejoue par Boss, une fois : `npm run lint` = exit 0. Serveur : 19 fichiers, 174 passes + 1 ignore. Client : 1er passage 468/469, echec `build-prod.test.js > build:prod ne modifie aucun fichier suivi (...)` (le fichier a dure 137 s pour un timeout de 120 s, `build-prod.test.js:81`, build lance en concurrence avec 47 autres fichiers). Le meme test seul : vert en 19 s. Client complet rejoue : 48 fichiers, 469/469 verts (build-prod 54 s). Conclusion : test instable sous charge, pas une regression des correctifs.
- Tests nommes presents : "S-01 token signed with the secret but without sv/bt is refused", "S-01 production refuses the .env.example placeholder secret", "S-02 5 addresses of one /64 give 429 from the 4th", "S-03 seed does not overwrite an existing (edited, unpublished) project", "S-05 invalid gzip body returns BAD_REQUEST without zlib code/message", "C1 une image media[{url,alt}] ..." (gallery.contract.test.jsx), cas C3 dans build-prod.test.js.

## Verdict : PASS (avec reserves)
Raisons : tous les correctifs annonces sont dans l'arbre, correspondent aux constats, lint et suites vertes (apres un echec de timeout reproduit comme instable). Aucun secret ajoute, aucune dependance ajoutee. Reserves ci-dessous. Le PASS n'est pas applique : rien n'est commite sans accord.

## Etat des constats
- Corriges : S-01, S-02 (partiel, voir ouvert), S-03, S-04 (doc/modele), S-05, C1, C2/C6/C8 (documentes), C3, C5, C4 (etape d'audit informative).
- Ouverts : S-02 plafond global de messages + duree de conservation/purge RGPD (decision produit) ; C4 montee vitest 3 -> 5 (branche dediee) ; C6 CSP non appliquee (depend de l'hebergeur) ; C7 rien a faire.

## Ameliorations proposees
1. Stabiliser `build-prod.test.js` : relever le timeout (180-240 s) ou l'isoler dans un projet vitest a part (`poolOptions` mono-fil) ; sinon le CI echouera au hasard.
2. `ci.yml` : `npm audit || true` est redondant avec `continue-on-error: true` ; garder une seule des deux.
3. Mutation manquante S-03 : l'assertion de garde NODE_ENV reste verte meme garde affaiblie (couverte par le controle d'URI). Ajouter un test URI locale + NODE_ENV=staging pour isoler la garde.
4. Au deploiement : appliquer la CSP de docs/SECURITE_HEBERGEMENT.md en mode Report-Only, la tester dans un vrai navigateur (champ piege `style=` et pointer-events du Starfield).

## NON PROUVE / NON VERIFIE
- Je n'ai pas rejoue la preuve "rouge sans correctif" (retrait du correctif + cmp) ; je m'appuie sur le rapport de l'agent de correction (rouge cite par nom de test, restauration par cmp). A rejouer avant fusion si souhaite.
- Rien execute sur un vrai MongoDB (injection NoSQL par lecture seulement) ; CSP/en-tetes jamais testes en navigateur ; workflow CI jamais execute sur GitHub ; SSRF GitHub par lecture de code sans faux fetch hostile ; client non relu ligne a ligne (140 fichiers, ciblage par grep).
- Instabilite du test build-prod : cause (charge) deduite des durees, non isolee par profilage.

## Decisions pour Mohamed
1. Accord pour commiter le lot (suggestion : un commit "correctifs verdict phase 7") ? Aucun commit sans votre feu vert.
2. Duree de conservation des messages de contact et plafond global (S-02) : choisir (ex. 12 mois + purge, plafond 500 messages).
3. Montee vitest 3 -> 5 : maintenant sur branche dediee, ou plus tard (risque limite au dev/CI).
4. Hebergeur cible pour appliquer la CSP et les en-tetes (C6) et confirmer `build:prod` comme commande de build (C2).
