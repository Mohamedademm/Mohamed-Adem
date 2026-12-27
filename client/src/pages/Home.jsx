import { useRef } from 'react';
import FeaturedProjects from '../components/home/FeaturedProjects.jsx';
import Hero from '../components/home/Hero.jsx';
import SocialLinks from '../components/home/SocialLinks.jsx';
import { useSite } from '../content/SiteContext.jsx';
import Seo from '../seo/Seo.jsx';
import { personLd } from '../seo/jsonld.js';
import { useScrollReveal } from '../components/home/useScrollReveal.js';

export default function Home() {
  const scope = useRef(null);
  useScrollReveal(scope);
  const site = useSite();
  return (
    <div ref={scope}>
      <Seo route="home" path="/" jsonLd={[personLd(site)]} />
      <Hero />
      <FeaturedProjects />
      <SocialLinks />
    </div>
  );
}
