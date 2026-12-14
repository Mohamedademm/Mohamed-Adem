import { useRef } from 'react';
import GithubLink from '../components/about/GithubLink.jsx';
import Hobbies from '../components/about/Hobbies.jsx';
import Intro from '../components/about/Intro.jsx';
import { Experience, Languages } from '../components/about/Journey.jsx';
import KnowWho from '../components/about/KnowWho.jsx';
import Portrait from '../components/about/Portrait.jsx';
import Quote from '../components/about/Quote.jsx';
import SkillGrid from '../components/about/SkillGrid.jsx';
import Study from '../components/about/Study.jsx';
import { useSite } from '../content/SiteContext.jsx';
import Seo from '../seo/Seo.jsx';
import { useScrollReveal } from '../components/home/useScrollReveal.js';

/** Sections dans l'ordre de l'ancien About ; chaque section vide n'est pas rendue. */
export default function About() {
  const scope = useRef(null);
  const site = useSite();
  useScrollReveal(scope);
  return (
    <div ref={scope}>
      <Seo route="about" path="/about" />
      <Intro />
      <KnowWho about={site.about} />
      <Study about={site.about} education={site.education} />
      <Hobbies hobbies={site.about?.hobbies} />
      <Quote quote={site.about?.quote} />
      <SkillGrid site={site} group="skill" />
      <SkillGrid site={site} group="tool" />
      <Experience items={site.experience} />
      <Languages items={site.languages} />
      <GithubLink site={site} />
      <Portrait portraitKey={site.about?.portraitKey} name={site.profile?.name ?? ''} />
    </div>
  );
}
