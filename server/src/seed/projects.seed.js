// Seed des 9 projets (cahier des charges, section 4).
// Textes d'apres les README des depots ; aucun chiffre invente. toConfirm: true
// = contenu a faire relire/confirmer par Mohamed avant publication.
const gh = (repo) => `https://github.com/Mohamedademm/${repo}`;
const T = (fr, en) => ({ fr, en });

export const projectsSeed = [
  {
    slug: 'smart-hand-iot',
    title: T('Smart Hand IoT', 'Smart Hand IoT'),
    summary: T(
      'Les gestes de la main, captés par webcam, pilotent un ESP32 simulé via MQTT.',
      'Hand gestures captured by webcam drive a simulated ESP32 over MQTT.',
    ),
    problem: T(
      "Relier la vision par ordinateur à un objet connecté sans matériel physique dédié.",
      'Connect computer vision to an IoT device without dedicated physical hardware.',
    ),
    solution: T(
      "Une page web (MediaPipe) compte les doigts levés (0 à 5), dessine la main et publie le geste en MQTT ; un ESP32 simulé sous Wokwi valide le message, commande 3 LED et affiche la main sur un écran OLED.",
      'A web page (MediaPipe) counts raised fingers (0 to 5), draws the hand and publishes the gesture over MQTT; an ESP32 simulated in Wokwi validates the message, drives 3 LEDs and shows the hand on an OLED screen.',
    ),
    result: T(
      "Chaîne complète caméra → MQTT → ESP32 simulé fonctionnelle, avec retour d'état (en ligne, LED).",
      'Working end-to-end chain camera → MQTT → simulated ESP32, with status feedback (online, LEDs).',
    ),
    stack: ['MediaPipe', 'MQTT', 'ESP32', 'Wokwi'],
    role: 'Conception et développement',
    repos: [gh('smart-hand-iot')],
    demo: { type: 'none' },
    featured: true,
    order: 1,
    toConfirm: false,
  },
  {
    slug: 'cafe-arabesque',
    title: T('Café Arabesque', 'Café Arabesque'),
    summary: T('Site vitrine et administration pour un café.', 'Showcase website and admin panel for a café.'),
    problem: T(
      "Donner à un café une présence en ligne qu'il peut gérer lui-même.",
      'Give a café an online presence it can manage by itself.',
    ),
    solution: T(
      'Application React / Node.js / MongoDB (Vite) avec site public et espace d\'administration.',
      'React / Node.js / MongoDB (Vite) application with a public site and an admin area.',
    ),
    result: T('Résultat à confirmer (démo à capturer).', 'Outcome to be confirmed (demo to be captured).'),
    stack: ['React', 'Node.js', 'MongoDB', 'Vite'],
    role: 'Développement full-stack',
    repos: [gh('arabesque')],
    demo: { type: 'none' },
    featured: false,
    order: 2,
    toConfirm: true,
  },
  {
    slug: 'al-amine',
    title: T('Al Amine', 'Al Amine'),
    summary: T(
      'E-commerce B2C haut de gamme avec gestion de stock distribuée.',
      'High-end B2C e-commerce with distributed inventory management.',
    ),
    problem: T(
      'Piloter une boutique en ligne avec un contrôle opérationnel professionnel, des prix flexibles et une logistique intelligente.',
      'Run an online store with professional operational control, flexible pricing and smart logistics.',
    ),
    solution: T(
      'Vitrine et consoles de gestion en React 19, API Node.js, Prisma et PostgreSQL, thème clair et sombre, déployé sur Vercel et Neon.',
      'Storefront and management consoles in React 19, Node.js API, Prisma and PostgreSQL, light and dark themes, deployed on Vercel and Neon.',
    ),
    result: T(
      'Application déployée et accessible en démo en ligne ; trois sprints terminés selon le README.',
      'Application deployed with a live demo; three sprints completed according to the README.',
    ),
    stack: ['React 19', 'Node.js', 'Prisma', 'PostgreSQL'],
    role: 'Développement full-stack',
    repos: [gh('AL_amin')],
    demo: { type: 'live', url: 'https://al-amin-nine.vercel.app' },
    featured: true,
    order: 3,
    toConfirm: false,
  },
  {
    slug: 'boutiqueki',
    title: T('BoutiqueKi', 'BoutiqueKi'),
    summary: T(
      'Marketplace SaaS multi-boutiques : vendeurs, clients et administrateur.',
      'Multi-store SaaS marketplace: sellers, customers and an administrator.',
    ),
    problem: T(
      'Permettre à plusieurs vendeurs de tenir leur boutique sur une même plateforme supervisée.',
      'Let several sellers run their store on one supervised platform.',
    ),
    solution: T(
      'Les vendeurs créent boutique et produits, les clients explorent, commandent et suivent leurs commandes, un admin supervise. API Node.js / Express avec Zod et JWT, intégration continue GitHub.',
      'Sellers create their store and products, customers browse, order and track orders, an admin supervises. Node.js / Express API with Zod and JWT, GitHub continuous integration.',
    ),
    result: T('Résultat à confirmer (démo à capturer).', 'Outcome to be confirmed (demo to be captured).'),
    stack: ['Node.js', 'Express', 'Zod', 'JWT', 'GitHub Actions'],
    role: 'Développement full-stack',
    repos: [gh('Boutiqueki')],
    demo: { type: 'none' },
    featured: false,
    order: 4,
    toConfirm: true,
  },
  {
    slug: 'edumaster',
    title: T('EduMaster', 'EduMaster'),
    summary: T(
      'Plateforme éducative avec IA et paiement PayPal.',
      'Educational platform with AI and PayPal payments.',
    ),
    problem: T(
      "Proposer des cours en ligne enrichis par l'IA avec paiement intégré.",
      'Offer online courses enriched by AI with built-in payments.',
    ),
    solution: T(
      'Front React, API Express, base MongoDB Atlas, IA Gemini et paiement PayPal (stack indiquée au cahier des charges).',
      'React front end, Express API, MongoDB Atlas database, Gemini AI and PayPal payments (stack taken from the project brief).',
    ),
    result: T('Résultat à confirmer (démo à capturer).', 'Outcome to be confirmed (demo to be captured).'),
    stack: ['React', 'Express', 'MongoDB Atlas', 'Gemini', 'PayPal'],
    role: 'Développement full-stack',
    repos: [gh('EduMasterV4')],
    demo: { type: 'none' },
    featured: false,
    order: 5,
    toConfirm: true,
  },
  {
    slug: 'draxlmaier',
    title: T('Draxlmaier', 'Draxlmaier'),
    summary: T(
      'Application mobile de communication interne pour employés.',
      'Mobile internal communication app for employees.',
    ),
    problem: T(
      "Faciliter la communication interne entre employés, managers et administrateurs.",
      'Make internal communication easier between employees, managers and administrators.',
    ),
    solution: T(
      'Application Flutter (Provider, Clean Architecture, Material Design 3) et backend Express / MongoDB avec Socket.io en temps réel, authentification JWT et rôles (Admin, Manager, Employé), sécurisé avec Helmet, CORS et limitation de débit.',
      'Flutter app (Provider, Clean Architecture, Material Design 3) and Express / MongoDB backend with real-time Socket.io, JWT authentication and roles (Admin, Manager, Employee), secured with Helmet, CORS and rate limiting.',
    ),
    result: T('Résultat à confirmer (captures à fournir).', 'Outcome to be confirmed (screenshots to be provided).'),
    stack: ['Flutter', 'Express', 'MongoDB', 'Socket.io', 'JWT'],
    role: 'Développement mobile et backend',
    repos: [gh('Draxlmaier-app')],
    demo: { type: 'none' },
    featured: false,
    order: 6,
    toConfirm: true,
  },
  {
    slug: 'pfe-annexes-qr',
    title: T('PFE Annexes QR', 'PFE Annexes QR'),
    summary: T(
      "Consultation des annexes d'un rapport PFE par QR code.",
      'Consulting the appendices of a final-year report through a QR code.',
    ),
    problem: T(
      "Donner accès aux annexes d'un rapport papier sans l'alourdir.",
      'Give access to the appendices of a printed report without bloating it.',
    ),
    solution: T(
      'Plateforme web avec frontend React.js et backend Node.js / Express.js, accessible par QR code.',
      'Web platform with a React.js front end and a Node.js / Express.js backend, reachable via QR code.',
    ),
    result: T('Plateforme en ligne (démo live).', 'Platform online (live demo).'),
    stack: ['React', 'Express'],
    role: 'Développement full-stack',
    repos: [gh('ayoub-PFE')],
    demo: { type: 'live', url: 'https://ayoub-pfe.vercel.app' },
    featured: false,
    order: 7,
    toConfirm: true,
  },
  {
    slug: 'gestion-logistique',
    title: T('Plateforme de Gestion Logistique', 'Logistics Management Platform'),
    summary: T('Plateforme web de gestion logistique.', 'Web platform for logistics management.'),
    problem: T(
      'Suivre et gérer des opérations logistiques depuis une interface web.',
      'Track and manage logistics operations from a web interface.',
    ),
    solution: T(
      'Application React, TypeScript et Vite ; description détaillée à rédiger (le README est celui du modèle).',
      'React, TypeScript and Vite application; detailed description to be written (the README is the template one).',
    ),
    result: T('Résultat à confirmer (démo à capturer).', 'Outcome to be confirmed (demo to be captured).'),
    stack: ['React', 'TypeScript', 'Vite'],
    role: 'Développement front-end',
    repos: [gh('Plateforme-de-Gestion-Logistique')],
    demo: { type: 'none' },
    featured: false,
    order: 8,
    toConfirm: true,
  },
  {
    slug: 'mobile-evenements',
    title: T('Application mobile événements', 'Events mobile application'),
    summary: T("Application mobile d'administration d'événements.", 'Mobile application for event administration.'),
    problem: T(
      "Gérer des événements depuis un téléphone.",
      'Manage events from a phone.',
    ),
    solution: T(
      'Application Flutter (event_admin_app) ; description détaillée à rédiger (le README est celui du modèle).',
      'Flutter application (event_admin_app); detailed description to be written (the README is the template one).',
    ),
    result: T('Résultat à confirmer (captures à fournir).', 'Outcome to be confirmed (screenshots to be provided).'),
    stack: ['Flutter'],
    role: 'Développement mobile',
    repos: [gh('application-mobile_evenements')],
    demo: { type: 'none' },
    featured: false,
    order: 9,
    toConfirm: true,
  },
].map((p) => ({
  ...p,
  media: [],
}));
