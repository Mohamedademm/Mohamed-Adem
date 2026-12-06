import { useRef } from 'react';
import Intro from '../components/about/Intro.jsx';
import Journey from '../components/about/Journey.jsx';
import Skills from '../components/about/Skills.jsx';
import Seo from '../seo/Seo.jsx';
import { useScrollReveal } from '../components/home/useScrollReveal.js';

export default function About() {
  const scope = useRef(null);
  useScrollReveal(scope);
  return (
    <div ref={scope}>
      <Seo route="about" path="/about" />
      <Intro />
      <Skills />
      <Journey />
    </div>
  );
}
