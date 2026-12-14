// Contenu de depart du site (ancien About traduit). Aucune coordonnee reelle : email/phone vides et non visibles.
// Tout est marque toConfirm : a relire par le proprietaire (traduction FR, formulation des etudes, competences).
import { SECTION_NAMES } from '../schemas/site.js';

export const siteSeed = {
  profile: {
    name: 'BEN AMARA Mohamed',
    headline: { fr: 'Développeur full stack MERN', en: 'MERN full stack developer' },
    location: 'Monastir, Tunisie',
    photoKey: '',
  },
  home: {
    greeting: { fr: 'Bonjour !', en: 'Hi there!' },
    intro: [
      {
        fr: 'Je construis des sites web et des applications mobiles avec la pile MERN : MongoDB, Express.js, React.js et Next.js.',
        en: 'I build websites and mobile applications with the MERN stack: MongoDB, Express.js, React.js and Next.js.',
      },
    ],
    typed: [
      { fr: 'Développeur logiciel', en: 'Software Developer' },
      { fr: 'Développeur MERN', en: 'MERN Stack Developer' },
    ],
  },
  about: {
    title: { fr: 'Qui suis-je', en: 'Know who I am' },
    bio: [
      {
        fr: 'Bonjour, je suis BEN AMARA Mohamed, de Monastir en Tunisie.',
        en: 'Hi everyone, I am BEN AMARA Mohamed from Monastir, Tunisia.',
      },
      {
        fr: 'Je suis à l’aise en programmation, en développement web et en support informatique (C, C++, Java, Python, SQL). L’IA, le big data et la programmation compétitive me passionnent.',
        en: 'I am skilled in programming, web development and IT support (C, C++, Java, Python, SQL). I am passionate about AI, big data and competitive programming.',
      },
    ],
    study: {
      fr: 'J’étudie le développement de systèmes informatiques à l’ISET de Sousse.',
      en: 'I study computer system development at ISET Sousse.',
    },
    hobbies: [
      { fr: 'Jouer aux jeux vidéo', en: 'Playing games' },
      { fr: 'Essayer de nouvelles expériences', en: 'Trying new experiences' },
      { fr: 'Voyager', en: 'Travelling' },
    ],
    quote: {
      fr: 'S’efforcer de construire des choses qui font la différence !',
      en: 'Strive to build things that make a difference!',
    },
    portraitKey: '',
  },
  skills: [],
  education: [],
  experience: [],
  languages: [],
  social: [
    { id: 'github', label: 'GitHub', url: 'https://github.com/Mohamedademm', order: 0 },
    { id: 'linkedin', label: 'LinkedIn', url: 'https://www.linkedin.com/in/mohamed-adem-20mt047147', order: 1 },
    { id: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/adem.mohamed0', order: 2 },
  ],
  contact: {
    email: { value: '', visible: false },
    phone: { value: '', visible: false },
    city: 'Monastir, Tunisie',
  },
  footer: {
    text: {
      fr: 'Conçu et développé par BEN AMARA Mohamed',
      en: 'Designed and Developed by BEN AMARA Mohamed',
    },
  },
  toConfirm: [...SECTION_NAMES],
};
