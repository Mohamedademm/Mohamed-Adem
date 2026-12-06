import { useT } from '../../i18n/useT.js';
import Provisional from '../../content/Provisional.jsx';
import Card from '../ui/Card.jsx';
import Section from '../ui/Section.jsx';
import NavButton from '../home/NavButton.jsx';

// Chaque bloc = un texte provisoire (cle de locale about.provisional.<id>) + son badge ; aucune date ni employeur.
const BLOCKS = [
  { id: 'education', titleKey: 'journey.education', textKey: 'provisional.education', badge: <Provisional id="about.education" /> },
  { id: 'experience', titleKey: 'journey.experience', textKey: 'provisional.experience', badge: <Provisional id="about.experience" /> },
  { id: 'journey', titleKey: 'journey.journey', textKey: 'provisional.journey', badge: <Provisional id="about.journey" /> },
];

/** Parcours en liste ordonnee verticale (sans dates : provisoire), puis CV et appels a l'action. */
export default function Journey() {
  const t = useT('about');
  return (
    <Section title={t('journey.title')} id="journey">
      <p data-reveal className="-mt-4 mb-6 max-w-2xl text-muted">
        {t('journey.lead')}
      </p>
      <ol className="m-0 list-none space-y-4 border-l-2 border-border p-0 pl-6">
        {BLOCKS.map((b) => (
          <li key={b.id} data-reveal className="relative">
            <span aria-hidden="true" className="absolute -left-[1.9rem] top-6 h-3 w-3 rounded-full bg-accent shadow-halo" />
            <Card as="section" aria-labelledby={`journey-${b.id}`}>
              <h3 id={`journey-${b.id}`} className="m-0 mb-2 font-display text-lg font-bold">
                {t(b.titleKey)}
              </h3>
              <p className="m-0 text-muted">
                {t(b.textKey)}
                {b.badge}
              </p>
            </Card>
          </li>
        ))}
      </ol>
      <Card as="section" aria-labelledby="cv-title" data-reveal className="mt-8">
        <h3 id="cv-title" className="m-0 mb-2 font-display text-lg font-bold">
          {t('cv.title')}
        </h3>
        <p className="m-0 text-muted">
          {t('provisional.cv')}
          <Provisional id="about.cv" />
        </p>
      </Card>
      <div data-reveal className="mt-8 flex flex-wrap gap-3">
        <NavButton href="/projects">{t('cta.projects')}</NavButton>
        <NavButton href="/contact" variant="secondary">
          {t('cta.contact')}
        </NavButton>
      </div>
    </Section>
  );
}
