# Ancien site : https://portfolio2025-khaki.vercel.app (releve du 2026-12-14, lecture seule)

Constat : c'est une SPA React (CRA, Bootstrap + react-bootstrap) derivee du template public soumyajit4419/Portfolio. Le titre d'onglet, les meta og et plusieurs liens projets pointent encore vers le template (S0umyajit). Rendu obtenu via Chrome headless (WebFetch ne voit que le titre).
Routes : `/` , `/about`, `/project` (pas /projects), `/resume`, `/blogs` (Blogs = lien externe https://soumyajitblogs.vercel.app/, hors site ; la route /blogs affiche l'accueil). Le site est mono-langue EN : aucune version FR, aucun selecteur de langue.

## Navigation / pied de page
- Barre fixe : Home, About, Projects, Resume, Blogs ; bouton burger mobile ; fond #181a27, flou au defilement, souligne violet #c95bf5 au survol.
- Pied : "Designed and Developed by BEN AMARA Mohamed" ; "Copyright (c) 2026 SB" (SB = initiales du template, a corriger).
- Reseaux : GitHub https://github.com/Mohamedademm ; LinkedIn https://www.linkedin.com/in/mohamed-adem-20mt047147/ ; Instagram https://www.instagram.com/adem.mohamed0?igsh=dDdud2IyMHFhbWU= (parametre igsh = jeton de partage, a retirer).

## Accueil `/`
1. "Hi There! (emoji main)" ; "I'M BEN AMARA Mohamed" ; texte tape en boucle (Typed) : Software Developer / Freelancer / MERN Stack Developer / Open Source Contributor (cites du template, a valider).
2. "LET ME INTRODUCE MYSELF" : "I fell in love with development , design and I have at least learnt something, I think..." ; "I am fluent in classics like Javascript, PHP and Go." ; "My field of Interest's are building new Website and mobile application" ; "I apply my passion for developing products using the MERN stack: MongoDB, Express.js, React.js and Next.js."
3. Image : home-main.svg (illustration) ; "FIND ME ON / Feel free to connect with me" + 3 icones sociales.

## About `/about` (ordre des sections)
1. "Know Who I'M" : "Hi Everyone, I am BEN AMARA Mohamed from Monastir, Tunisia."
2. "I study computer system development at ISET Sousse and will graduate in this year."
3. "I'm skilled in programming, web development, and IT support, with expertise in C, C++, Java, Python, and SQL. I'm passionate about AI, big data, and competitive programming."
4. "Apart from coding, some other activities that I love to do!" : Playing Games ; trying new experiences ; Travelling.
5. Citation : "Strive to build things that make a difference!"
6. "Professional Skillset" : grille d'icones SANS texte (4.5em, cadre violet) ; noms non lisibles dans le DOM (non verifie : probablement C++, JS, Node, Mongo, React, Git... du template).
7. "Tools I use" : meme grille d'icones sans texte (noms non verifies).
8. "Days I Code" : calendrier de contributions GitHub (79 contributions sur l'annee au releve).
9. Image : about.png (portrait).
Pas de sections etudes/experiences/langues detaillees : une seule phrase d'etudes (ISET Sousse, informatique, diplome "cette annee").

## Resume `/resume`
- Bouton "Download CV" (haut et bas de page) + visionneuse PDF integree (react-pdf, "Loading PDF...").
- Fichier : `CV2025.pdf` (build : /static/media/CV2025.08f70fbd1828606ae958.pdf, 130 729 octets, application/pdf). URL : https://portfolio2025-khaki.vercel.app/static/media/CV2025.08f70fbd1828606ae958.pdf (non telecharge). Contenu du PDF non lu : etudes/experiences/competences/langues/coordonnees du CV = A FOURNIR par Mohamed (ou lecture du PDF avec son accord).

## Projects `/project` ("My Recent Works" / "Here are a few projects I've worked on recently.")
Cartes (image, titre, texte, boutons GitHub / Demo) :
1. Chatify : chat room react.js, Material-UI, Firebase ; messagerie temps reel, images, reactions. GitHub https://github.com/Mohamedademm/FullProject- ; Demo "https://chatify-4// 9.web.app/" (URL cassee).
2. Bits-0f-C0de : blog Next.js + Tailwind, contenu markdown, dark mode. GitHub soumyajit4419/Bits-0f-C0de ; Demo https://blogs.soumya-jit.tech/ (template).
3. Editor.io : editeur code/markdown react.js, apercu instantane, sauvegarde LocalStorage. GitHub soumyajit4419/Editor.io ; Demo https://editor.soumya-jit.tech/ (template).
4. Plant AI : PyTorch, CNN + transfer learning (ResNet34), 38 classes, 14 plantes, 98 % de precision, dataset Kaggle. GitHub soumyajit4419/Plant_AI ; Demo plant49-ai.herokuapp.com (template).
5. Ai For Social Good : NLP, detection de messages lies au suicide pour la prevention. GitHub soumyajit4419/AI_For_Social_Good (pas de demo).
6. Face Recognition and Emotion Detection : CNN FER-2013, Keras/TensorFlow, 60,1 %, OpenCV. GitHub soumyajit4419/Face_And_Emotion_Detection (pas de demo).
Seul le projet 1 est a Mohamed ; les 5 autres sont ceux du template (textes avec fautes d'origine : "Launguage", "sucide", "backened").

## Style (a reprendre)
- Police : Raleway (Google Fonts, 500), serif en secours ; corps 1.2em ; titres 2.4em.
- Fond : degrade 270deg #1b1429 -> #140f23 ; sections : degrade bottom-left hsla(0,3%,6%,.58) -> rgba(12,8,24,.90) ; navbar #181a27.
- Accent violet : texte `--imp-text-color` #c770f0 ; burger #be50f4 ; souligne nav #c95bf5 ; cartes d'icones : bordure 1.7px rgba(200,137,230,.64), ombre 4px 5px 4px 3px rgba(89,4,168,.14), rayon 5px.
- Bootstrap 5 (grille, navbar, boutons) ; transitions .3-.4s.

## Donnees personnelles : decision de publication requise
- Affichees publiquement : nom complet, ville (Monastir, Tunisie), etablissement (ISET Sousse), liens GitHub/LinkedIn/Instagram (identifiant LinkedIn contient "20mt047147", numero possiblement personnel ; igsh Instagram).
- Aucun telephone ni e-mail ni adresse postale visibles sur les pages. Le PDF CV2025 peut en contenir (non lu) : a verifier avant de le republier.
