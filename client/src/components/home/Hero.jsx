import { ArrowRight, Mail } from 'lucide-react';
import { useSite } from '../../content/SiteContext.jsx';
import { pick, selectSkills } from '../../content/site.js';
import { useI18n } from '../../i18n/I18nContext.jsx';
import { useT } from '../../i18n/useT.js';
import Tag from '../ui/Tag.jsx';
import NavButton from './NavButton.jsx';
import TypedText from './TypedText.jsx';

const HERO_STACK_MAX = 6;

/** Hero typographique : nom en tres grand corps, degrade (jetons) sur le prenom, repli sans degrade en contraste force. */
export default function Hero() {
  const t = useT('home');
  const { lang } = useI18n();
  const site = useSite();
  const words = (site?.profile?.name ?? '').trim().split(/\s+/).filter(Boolean);
  const last = words.length > 1 ? words[words.length - 1] : '';
  const first = last ? words.slice(0, -1).join(' ') : words.join(' ');
  const headline = pick(site?.profile?.headline, lang) || t('lead');
  const typed = (site?.home?.typed ?? []).map((v) => pick(v, lang)).filter(Boolean);
  const intro = (site?.home?.intro ?? []).map((v) => pick(v, lang)).filter(Boolean);
  const greeting = pick(site?.home?.greeting, lang);
  const stack = selectSkills(site, 'skill').filter((s) => typeof s.label === 'string' && s.label).slice(0, HERO_STACK_MAX);
  return (
    <section aria-labelledby="hero-title" className="mx-auto w-full max-w-6xl px-4 pb-12 pt-16 sm:px-6 sm:pt-24">
      <p data-reveal className="m-0 mb-4 font-mono text-sm uppercase tracking-widest text-accent">
        {greeting || headline}
      </p>
      <h1
        id="hero-title"
        className="m-0 break-words font-display text-[clamp(3rem,11vw,8rem)] font-bold leading-[0.95] tracking-tight"
      >
        <span className="block">{first}</span>{' '}
        <span className="block bg-[image:var(--gradient-halo)] bg-clip-text text-transparent forced-colors:bg-none forced-colors:text-text">
          {last}
        </span>
      </h1>
      <p data-reveal className="mb-4 mt-8 max-w-2xl text-xl text-text">
        {typed.length > 0 ? <TypedText items={typed} /> : headline}
      </p>
      {intro.length > 0 ? (
        intro.map((text) => (
          <p key={text} data-reveal className="m-0 mb-2 max-w-2xl text-base text-muted">
            {text}
          </p>
        ))
      ) : null}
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
      {stack.length > 0 ? (
        <ul data-reveal aria-label={t('stack.label')} className="m-0 mt-10 flex list-none flex-wrap gap-2 p-0">
          {stack.map((s) => (
            <li key={s.id ?? s.label}>
              <Tag tone="accent">{s.label}</Tag>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
