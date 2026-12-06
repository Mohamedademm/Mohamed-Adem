# Cahier des charges — Portfolio 2026 (MERN)

Version 1.0 — 2026-12-06 — Statut : **à valider par Mohamed** (rien n'est construit avant accord)

## 1. Constat de l'existant (preuves)

Source : https://portfolio2025-khaki.vercel.app/ + dépôt `Mohamedademm/Portfolio2025` + API GitHub publique.

| Constat | Preuve | Conséquence |
|---|---|---|
| L'ancien site est un **fork du modèle de Soumyajit4419** | `<title>` = « S0umyajit \| Portfolio », pied de page « © 2026 SB », lien GitHub `soumyajit4419/Portfolio`, README crédite l'auteur | Repartir de zéro, ne rien réutiliser du code ni des textes |
| La page **Projets montre les projets de l'autre auteur** (Chatify, Bits-0f-C0de, Editor.io, Plant AI, Suicide detection, Face emotion) | Page `/project` | Aucun de TES vrais projets n'y figure |
| Identité : « BEN AMARA Mohamed », stack MERN + Next.js, JS/PHP/Go | Page d'accueil | À reprendre, corriger (nom GitHub affiché « Mohamed1407 ») |
| Thème : fond sombre étoilé, accent violet `#c770f0`, police Raleway, logo « BM. », texte tapé | Capture + styles calculés | Identité visuelle à **conserver et moderniser** |
| 21 dépôts publics dont plusieurs doublons | API GitHub | Regrouper en ~9 projets présentables (voir §4) |
| Liens : GitHub `Mohamedademm`, LinkedIn `mohamed-adem-20mt047147`, Instagram `adem.mohamed0` | Pied de page | Réutilisés tels quels |

## 2. Objectifs, non-objectifs, anti-objectifs

**Objectifs** : (1) un portfolio qui présente TES vrais projets avec description, stack, rôle, captures et démo ; (2) design professionnel, moderne, fidèle au thème sombre/violet ; (3) vraie application MERN (pas un site statique) : contenu en base, panneau d'administration, formulaire de contact ; (4) rapide, accessible, bien référencé ; (5) évolutif (nouveaux projets sans toucher au code).

**Non-objectifs** : blog complet (phase d'extension), paiement, application mobile.

**Anti-objectifs (échec même si « ça marche »)** : contenu emprunté à un tiers ; projet affiché sans démo ni description ; secrets dans le dépôt ; animations qui ralentissent (LCP > 2,5 s, INP > 200 ms) ; site inutilisable sans souris ou en mobile.

## 3. Décisions de conception (mes choix, à corriger si besoin)

| Sujet | Choix | Raison |
|---|---|---|
| Front | React 19 + **Vite 7** + React Router, JavaScript/JSX | Vite 8/rolldown est bloqué par App Control sur cette machine (mémoire du projet LeadHunter) |
| Style | **Tailwind CSS 3.4** + variables CSS (tokens) | Tailwind 4 utilise un binaire natif susceptible d'être bloqué ; v3 est pur JS |
| Animation | **GSAP + ScrollTrigger** (+ `prefers-reduced-motion`) | Skills gsap-* déjà installés ; contrôle fin des performances |
| Back | **Node 24 + Express 5** + Mongoose + Zod + helmet + rate-limit | MERN ; validation et sécurité dès le départ |
| Base | **MongoDB** (Atlas en prod, local en dev) | MERN |
| Auth admin | JWT en cookie httpOnly, un seul compte admin (mot de passe via variable d'environnement, haché bcrypt) | Simple et sûr, pas d'inscription publique |
| Projets | Collection `projects` éditable dans l'admin + **import GitHub** (nom, langage, dépôt, date) via API serveur avec cache ; textes et médias saisis par nous | Pas de saisie double, pas de limite de débit côté visiteur |
| Démos | Par projet : lien live si déployé (AL_amin, ayoub-PFE, azer), sinon **captures + courte vidéo/GIF** réalisées avec Playwright sur copie locale ; Wokwi pour Smart Hand | « quelques démos pour expliquer chaque projet » |
| Langues | **FR + EN** (i18n, FR par défaut) | Recruteurs francophones et internationaux |
| Tests | Vitest + Testing Library (front), Vitest + Supertest (API), Playwright (parcours) | Règle Vortex : preuve avant verdict |
| Déploiement | Front Vercel, API Render, base Atlas — **jamais sans ton accord explicite** | Règle de prudence |

### Direction visuelle
Garder : fond nuit étoilé, violet `#c770f0` comme accent, logo « BM. ». Moderniser : typographie (Space Grotesk titres / Inter texte), grille « bento » pour les projets, cartes en verre dépoli léger, halos dégradés violet→indigo, curseur et transitions de section discrets, mode clair optionnel, étoiles en canvas léger (désactivé en mouvement réduit). Outils : `frontend-design`, `design-skills` (critique, systèmes, accessibilité), `impeccable` (texte seul), `gsap-*`, `fixing-motion-performance`.

## 4. Contenu : projets à présenter (regroupés)

| # | Projet | Dépôts | Démo | Stack (d'après README) |
|---|---|---|---|---|
| 1 | **Smart Hand IoT** — gestes de la main → MQTT → ESP32 (Wokwi) | smart-hand-iot | Wokwi + vidéo | MediaPipe, MQTT, ESP32 |
| 2 | **Café Arabesque** — site + admin | arabesque | à capturer | React, Node, MongoDB |
| 3 | **Al Amine** — e-commerce B2C + stock distribué | AL_amin | **live** al-amin-nine.vercel.app | React 19, Node, Prisma, PostgreSQL |
| 4 | **BoutiqueKi** — marketplace multi-boutiques SaaS | Boutiqueki, boutiqueki-frontend/backend_newV | à capturer | Node, MongoDB, CI GitHub |
| 5 | **EduMaster** — plateforme éducative IA/PayPal | EduMasterV4, BackendEduMaster-Final, FrontendEduMaster-* | à capturer | React, Express, Atlas, Gemini, PayPal |
| 6 | **Draxlmaier** — communication interne employés | Draxlmaier-app/-frontend, Backend-Draxlmaier-app | captures | Flutter, Express, MongoDB, Socket.io, JWT |
| 7 | **PFE Annexes QR** | ayoub-PFE | **live** ayoub-pfe.vercel.app | React, Express |
| 8 | **Plateforme de Gestion Logistique** | Plateforme-de-Gestion-Logistique | à capturer | React, TypeScript, Vite |
| 9 | **Application mobile événements** | application-mobile_evenements | captures | Flutter |
| + | Vero (restaurant), azer (live azer-two.vercel.app), Uvct-Training | — | à qualifier avec toi | — |

Les descriptions « problème → solution → résultat » seront rédigées d'après les README et le code réel ; tout chiffre non vérifiable sera marqué à confirmer, jamais inventé.

## 5. Fonctionnalités

**Site public** : accueil (accroche, rôle, CTA), à propos, compétences, projets (filtres par technologie, page détail avec galerie + démo + stack + lien dépôt), parcours (formation/expérience), CV téléchargeable, contact, bascule FR/EN, clair/sombre.
**API** : `GET /api/projects`, `GET /api/projects/:slug`, `POST /api/contact` (anti-spam, limite de débit), `POST /api/auth/login`, CRUD projets protégé, `POST /api/projects/import-github`.
**Admin** : connexion, liste et édition des projets (textes FR/EN, médias, ordre, « mis en avant »), boîte de réception des messages.
**Transverse** : SEO (balises, Open Graph, JSON-LD Person/CreativeWork, sitemap, robots), accessibilité WCAG 2.2 AA, Core Web Vitals, journal d'erreurs, CI.

## 6. Plan de travail (phases)

| Phase | Contenu | Livrable / critère d'acceptation | Dépend de |
|---|---|---|---|
| 0 | Cadrage : valider ce document, collecter bio, formation, expériences, e-mail, photo, CV | Document approuvé + fiche contenu | — |
| 1 | Socle : monorepo `client/` + `server/`, lint, scripts, `.env.example`, CI | `npm run dev` lance les deux ; CI verte | 0 |
| 2 | Design system : tokens, typographie, composants (bouton, carte, bento, nav), starfield | Page de démonstration + critique design | 0 |
| 3 | API + base : modèles, validation, auth, import GitHub, seed des 9 projets | Tests API verts (corps de réponse vérifiés) | 1 |
| 4 | Pages publiques : accueil, projets, détail, à propos, contact | Parcours Playwright vert, responsive 360→1920 px | 2, 3 |
| 5 | Admin | Création/édition d'un projet bout en bout | 3 |
| 6 | Médias et démos : captures Playwright, GIF/vidéos, Wokwi | 1 démo au moins par projet | 4 |
| 7 | i18n FR/EN, SEO, accessibilité, performance | Lighthouse ≥ 90 partout ; axe sans erreur critique | 4 |
| 8 | Revue : sécurité (relecture + claude-security), code-review, design-critique, **verdict Boss PASS/FAIL** | Rapport écrit avec ≥ 1 amélioration | 1–7 |
| 9 | Déploiement (sur ton accord) + mémoire | URL live vérifiée par le corps de réponse | 8 |

Parallélisme : 2 et 3 en parallèle après 1 ; 4 puis 5/6 ; SEO/a11y après les pages (règle Vortex). Fichiers exclusifs par tâche, un seul agent édite les fichiers de traduction.

## 7. Pistes d'amélioration continue (après la v1)
Blog en Markdown, études de cas détaillées, statistiques de visites respectueuses de la vie privée (Plausible), animations 3D légères (R3F) en option, génération automatique des images OpenGraph par projet, témoignages, section « open source », PWA, tests de charge, mode impression du CV, newsletter.

## 8. Risques
Contenu manquant (formation, expériences, chiffres) → il me faut tes infos réelles ; dépôts privés ou sans README → descriptions à valider avec toi ; réseau lent et App Control (binaires natifs bloqués) → versions pures JS ; démos nécessitant des clés/API → captures sur copie locale uniquement, jamais de production ni de secrets.
