import { ArrowRight, Mail } from 'lucide-react';
import { useT } from '../../i18n/useT.js';
import Provisional from '../../content/Provisional.jsx';
import Tag from '../ui/Tag.jsx';
import NavButton from './NavButton.jsx';

export const HERO_STACK = ['MongoDB', 'Express', 'React', 'Next.js', 'Node.js'];

/** Hero typographique : nom en tres grand corps, degrade (jetons) sur le prenom, repli sans degrade en contraste force. */
export default function Hero() {
  const t = useT('home');
  return (
    <section aria-labelledby="hero-title" className="mx-auto w-full max-w-6xl px-4 pb-12 pt-16 sm:px-6 sm:pt-24">
      <p data-reveal className="m-0 mb-4 font-mono text-sm uppercase tracking-widest text-accent">
        {t('lead')}
      </p>
      <h1
        id="hero-title"
        className="m-0 break-words font-display text-[clamp(3rem,11vw,8rem)] font-bold leading-[0.95] tracking-tight"
      >
        <span className="block">BEN AMARA</span>{' '}
        <span className="block bg-[image:var(--gradient-halo)] bg-clip-text text-transparent forced-colors:bg-none forced-colors:text-text">
          Mohamed
        </span>
      </h1>
      <p data-reveal className="mb-4 mt-8 max-w-2xl text-xl text-text">
        {t('tagline')}
      </p>
      <p data-reveal className="m-0 max-w-2xl text-base text-muted">
        {t('provisional.intro')}
        <Provisional id="home.intro" />
      </p>
      <div data-reveal className="mt-8 flex flex-wrap gap-3">
        <NavButton href="/projects">
          {t('cta.projects')}
          <ArrowRight aria-hidden="true" size={18} />
        </NavButton>
        <NavButton href="/contact" variant="secondary">
          <Mail aria-hidden="true" size={18} />
          {t('cta.contact')}
        </NavButton>
      </div>
      <ul data-reveal aria-label={t('stack.label')} className="m-0 mt-10 flex list-none flex-wrap gap-2 p-0">
        {HERO_STACK.map((name) => (
          <li key={name}>
            <Tag tone="accent">{name}</Tag>
          </li>
        ))}
      </ul>
    </section>
  );
}
