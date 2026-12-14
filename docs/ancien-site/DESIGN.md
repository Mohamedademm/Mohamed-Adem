# Design de l'ancien site (https://portfolio2025-khaki.vercel.app)

Source : feuille `static/css/main.18c476ba.css` et bundle `static/js/main.7bef9d7f.js` (lecture seule, telecharges hors projet). Base : React (create-react-app) + Bootstrap 5 + react-bootstrap + react-pdf + tsparticles + Typewriter. Les valeurs ci-dessous sont celles du CSS reel. Non verifie : rendu visuel en navigateur (pas de capture faite), comportement exact des animations au defilement.

## 1. Palette

| Role | Valeur | Source |
|---|---|---|
| Fond body | `linear-gradient(270deg, #1b1429, #140f23)` | `body` |
| Fond preloader | `#0c0513` | `#preloader` |
| Fond navbar | `#181a27` (sticky : `#1b1a2ea9` + `backdrop-filter: blur(15px)` + ombre `0 10px 10px 0 rgba(9,5,29,.171)`) | `.navbar`, `.sticky` |
| Fond footer | `#0a0416` | `.footer` |
| Voile section accueil | `--image-gradient: linear-gradient(to bottom left, hsla(0,3%,6%,.678), rgba(12,10,22,.863))` + image `home-bg.jpg` | `.home-section` |
| Voile autres sections (projets, resume, blogs, about) | `--section-background-color: linear-gradient(to bottom left, hsla(0,3%,6%,.582), rgba(12,8,24,.904))` | `.project-section`, `.resume-section` |
| Texte | `#fff` (brand `#fafafa`) | navbar, cartes, resume |
| Accent texte `.purple` | `--imp-text-color: #c770f0` | `.purple` |
| Nom (titre accueil) | `#cd5ff8` | `.main-name` |
| Souligne lien actif | `#c95bf5` (barre 5 px, rayon 16 px, largeur 0 puis pleine) | `.navbar-nav .nav-item a:after` |
| Burger | barres `#be50f4`, 27x4 px, marge 5 px | `.navbar-toggler span` |
| Bouton primaire | fond/bordure `#623686`, texte `#fff` ; hover `#6d20c5d7` | `.btn-primary` |
| Bouton fork/like | `#934cce5e` (like) ; hover fork `#a24dd386` + `translateY(-2px)` | `.like-btn`, `.fork-btn-inner` |
| Icones tech : bordure | `1.7px solid rgba(200,137,230,.637)` ; hover `2.2px solid rgba(197,115,230,.883)` | `.tech-icons` |
| Resume : titre de bloc | fond `#5234795d` | `.resume-item .resume-title` |
| Resume : puce timeline | fond `#fff`, bordure `2px #8a49a8`, 16 px | `.resume-item:before` |
| Scrollbar | piste `#2d1950`, pouce `rgba(178,121,216,.959)` (hover `rgba(222,130,235,.911)`), largeur 7 px, rayon 12 px | `::-webkit-scrollbar*` |
| Curseur typewriter | `#b562d6` (masque en pratique) | `.Typewriter__cursor` |

Mode clair : AUCUN. Le site est uniquement sombre (pas de media query `prefers-color-scheme`, pas de bascule).

## 2. Typographie

- Police unique : **Raleway** (Google Fonts, graisse 500 seule, import `@import` externe), `font-family: Raleway, serif !important`. Lissage `antialiased`.
- Navbar : `font-size: 1.4rem`. Titre de page `.heading` : `2.4em`, `padding-left: 50px`. `.project-heading` : `2.3em`, poids 500. Corps accueil/a-propos : `1.2em`. `.resume-title` : `2em`, poids 700 (bloc : `.9em`, poids 600, interligne 18 px). Pied de page `h3` : `1em`.
- Pas d'echelle fluide (`clamp`), tailles en em fixes.

## 3. Espacements, rayons, ombres

- Navbar : `padding: 1rem 2rem`, liens `padding: 0 1rem`, `.nav-item` `margin-left: 20px`, transition `all .3s ease-out`.
- Sections : accueil `padding 30px` haut/bas (+ `.myAvtar` `padding-top: 9em`), a-propos accueil `70px`, projets `padding-top: 150px / bottom 30px`, resume `padding-top: 110px / bottom 30px`, blog carte `50px 25px`.
- Rayons : cartes image `10px`, icones tech `5px`, boutons like `5px`, icones sociales cercle `50%` (40x40, fond `hsla(0,0%,100%,.972)`), cartes Bootstrap `.25rem`.
- Ombres : carte projet `0 4px 5px 3px rgba(119,53,136,.459)` (fond transparent, opacite .9, transition `.5s`) ; carte blog hover `0 3px 3px 5px rgba(155,88,173,.65)` + `scale(1.02)` ; icones tech `4px 5px 4px 3px rgba(89,4,168,.137)` ; halo icone sociale hover `0 0 15px #801f95` + `scale(1.1)`.

## 4. Composants

- **Navbar** : `expand="md"`, fixe en haut ; devient `.sticky` (flou + fond translucide) apres un seuil de defilement ; lien actif = barre violette qui s'etend ; burger anime (croix a `rotate(+-135deg)`).
- **Boutons** : Bootstrap `.btn-primary` recolore (violet `#623686`), icone + `&nbsp;` + libelle ; `max-width: 250px` pour "Download CV".
- **Cartes projet** : fond transparent, ombre violette, texte blanc, image `card-img-top` (rayon 10, opacite .8, padding 20), 2 boutons (GitHub, Demo).
- **Icones de competences** : grille de pastilles bordees violet (react-icons, `4.5em`), zoom `1.05` au survol.
- **Citation** : `.quote-card-view` transparent, sans bordure.
- **Fond etoile** : tsparticles plein ecran `position: fixed`, 160 particules (densite 1500), taille 1, sans lignes, `move: direction right, speed .05`, opacite animee (min .05, vitesse 1), clic = `push` 1 particule, `retina_detect`.
- **Preloader** : plein ecran `#0c0513` + SVG centre, `z-index: 999999`, retire apres chargement.
- **Animations** : emoji main `.wave` (2.1 s infini, rotation 14/10/0 deg), typewriter sur l'accueil, `likeAnimation` .85 s, transitions .3 a .5 s. Pas de `prefers-reduced-motion`.

## 5. Page /resume (precision importante)

La page n'est PAS une feuille HTML a deux colonnes : elle affiche **la page 1 du PDF `CV2025.pdf`** via `react-pdf` (`<Document file=... ><Page pageNumber=1 scale={largeur>786 ? 1.7 : .6}>`), centree dans `.resume-section` (voile violet sombre, `padding-top: 110px`). La "feuille blanche" est la page du PDF elle-meme (le contenu, titres bleus et deux colonnes, est dans le PDF). Un bouton "Download CV" (`btn-primary`, `max-width 250px`, centre) est place AU-DESSUS et AU-DESSOUS du PDF, `target=_blank`. Les classes `.resume-item` / `.resume-left` existent dans le CSS mais ne sont pas utilisees par cette page.
Consequence pour l'admin : remplacer le PDF = remplacer le fichier servi (import/export du CV), le rendu suit.

## 6. Structure des pages (JS)

Accueil : salut "Hi There!" + vague, nom `.main-name`, typewriter, avatar `home-main.svg`, section "LET ME INTRODUCE MYSELF" (`.home-about-*`), liens sociaux ronds, "Professional Skillset" (icones), "Tools I use", "Days I Code" (graphe), citation. A-propos : "Know Who I'M", image `about.png`, 3 blocs `.about-activity`. Projets : "My Recent Works", 6 cartes (chatify, suicide, BM, blog, codeEditor, emotion, leaf). Pied : "Designed and Developed by BEN AMARA Mohamed", "Copyright", icones `.footer-icons`.

## 7. Ecarts avec le nouveau projet (`client/src/styles/tokens.css`, `client/tailwind.config.js`)

| Sujet | Ancien site | Nouveau projet | Ecart / decision proposee |
|---|---|---|---|
| Accent | `#c770f0` | `--color-accent: #c770f0` (dark) | Identique. Clair : `#9333c9` (necessaire pour le contraste, pas dans l'ancien) |
| Fond | degrade `#1b1429` vers `#140f23` | `--color-bg: #0b0716` plat | Plus sombre et sans degrade : ajouter `--gradient-body` |
| Fond navbar/footer | `#181a27` / `#0a0416` | pas de jeton | Ajouter `--color-nav`, `--color-footer` |
| Surface carte | transparente | `--color-surface: #1b1540` plein | Ajouter variante transparente + ombre violette |
| Texte | `#fff` | `#f3effa` | Quasi identique (acceptable) |
| Texte attenue | aucun (opacite .8) | `#b8aed0` | Nouveau, OK |
| Bouton primaire | `#623686` fond, hover `#6d20c5d7` | accent `#c770f0` + `--color-accent-contrast #0b0716` | Differe : l'ancien bouton est violet fonce a texte blanc. Contraste blanc sur `#623686` = environ 9:1 (calcul a refaire), donc conforme : ajouter `--color-button` |
| Police | Raleway 500 seule | Space Grotesk (titres) + Inter (corps) | Ecart majeur : pour "meme style", passer a Raleway (poids 400 a 700), a auto-heberger (pas d'`@import` Google) |
| Tailles | em fixes (2.4em, 1.4rem nav) | echelle `rem` + `clamp` | Garder l'echelle fluide ; caler `--text-3xl` sur 2.4em |
| Rayon | 5 / 10 px, cercle | 0.375 / 0.75 / 1.25 rem | Ajouter `--radius-xs: 5px` et utiliser 10 px (`radius-md` 12 px proche) |
| Ombres | halos violets rgba(119,53,136,.459) | `--shadow-*` noires + halo accent | Ajouter `--shadow-card: 0 4px 5px 3px rgba(119,53,136,.459)` |
| Verre / flou | navbar `blur(15px)` + `#1b1a2ea9` | `--glass-blur: 14px`, glass 60 % surface | Proche, aligner sur 15 px |
| Mode clair | absent | `data-theme=light` present | Garder (plus que l'ancien) ; l'ancien est sombre uniquement : defaut sombre |
| Fond etoile | tsparticles 160 pts, vitesse .05 | canvas maison 30 fps (phase 8) | Equivalent visuel a verifier : meme densite, taille 1, derive vers la droite, clic = +1 etoile |
| Mouvement reduit | non gere | gere | Garder |
| Couleur secondaire | aucune (monochrome violet) | `--color-indigo #818cf8` | Facultatif, a limiter |
| Resume | PDF dans section violette + 2 boutons | non encore repris | A creer : visionneuse PDF (`/resume`) + bouton telecharger + admin import/export |

Jetons proposes a ajouter (a faire par Design/Dev, non fait ici) : `--gradient-body`, `--section-overlay`, `--color-nav`, `--color-footer`, `--color-button`, `--color-button-hover`, `--shadow-card`, `--shadow-card-hover`, `--border-tech`, `--radius-xs`, `--scrollbar-*`.

## 8. Remarques

- Les couleurs de l'ancien site sont en dur et avec `!important` partout : on reprend les valeurs, pas la structure CSS.
- L'ancien site n'a pas de focus visible personnalise (`outline: 0` sur le burger) et pas de gestion du contraste : garder les jetons d'accessibilite du nouveau projet.
- Contenu du pied de page et du nom : "BEN AMARA Mohamed" (le titre HTML de l'ancien site dit encore "S0umyajit | Portfolio", reste du modele de depart a ne pas reprendre).
