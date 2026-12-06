import { useEffect, useRef } from 'react';
import { ArrowRight, Check, Info, TriangleAlert, OctagonAlert } from 'lucide-react';
import Starfield from '../components/fx/Starfield.jsx';
import { useReducedMotion } from '../components/fx/useReducedMotion.js';
import Nav from '../components/ui/Nav.jsx';
import ThemeToggle from '../components/ui/ThemeToggle.jsx';
import Section from '../components/ui/Section.jsx';
import Button from '../components/ui/Button.jsx';
import Tag from '../components/ui/Tag.jsx';
import Card from '../components/ui/Card.jsx';
import GlassCard from '../components/ui/GlassCard.jsx';
import BentoGrid, { BentoItem } from '../components/ui/BentoGrid.jsx';

const NAV_LINKS = [
  { href: '#couleurs', label: 'Couleurs' },
  { href: '#typographie', label: 'Typographie' },
  { href: '#composants', label: 'Composants' },
  { href: '#mouvement', label: 'Mouvement' },
];

const SWATCHES = [
  ['bg-bg', 'Fond'],
  ['bg-bg-elevated', 'Fond élevé'],
  ['bg-surface', 'Surface'],
  ['bg-accent', 'Accent'],
  ['bg-indigo', 'Indigo'],
  ['bg-success', 'Succès'],
  ['bg-warning', 'Alerte'],
  ['bg-danger', 'Erreur'],
  ['bg-info', 'Info'],
];

const TYPE_SCALE = [
  ['text-4xl', 'Titre 4xl'],
  ['text-3xl', 'Titre 3xl'],
  ['text-2xl', 'Titre 2xl'],
  ['text-xl', 'Titre xl'],
  ['text-base', 'Texte courant'],
  ['text-sm', 'Texte secondaire'],
];

/** GSAP est chargé à la demande (hors bundle initial) et jamais sous prefers-reduced-motion. */
export const loadGsap = () => import('gsap').then((m) => m.gsap ?? m.default);

function useReveal(scopeRef, reduced) {
  useEffect(() => {
    if (reduced || !scopeRef.current) return undefined;
    let ctx;
    let cancelled = false;
    loadGsap().then((gsap) => {
      if (cancelled || !scopeRef.current) return;
      ctx = gsap.context(() => {
        gsap.from('[data-reveal]', {
          opacity: 0,
          y: 16,
          duration: 0.5,
          ease: 'power2.out',
          stagger: 0.06,
          clearProps: 'opacity,transform',
        });
      }, scopeRef);
    });
    return () => {
      cancelled = true;
      ctx?.revert();
    };
  }, [reduced, scopeRef]);
}

export default function DesignDemo() {
  const reduced = useReducedMotion();
  const scope = useRef(null);
  useReveal(scope, reduced);

  return (
    <div ref={scope} className="relative isolate min-h-screen">
      <Starfield />
      <a
        href="#contenu"
        className="absolute left-4 top-2 z-10 inline-flex min-h-touch -translate-y-24 items-center rounded-md bg-accent px-4 text-accent-contrast focus:translate-y-0"
      >
        Aller au contenu
      </a>
      <header>
        <Nav brand="Portfolio" label="Navigation de la démonstration" links={NAV_LINKS} actions={<ThemeToggle />} />
      </header>

      <main id="contenu">
        <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6" aria-labelledby="demo-titre">
          <p data-reveal className="mb-3 font-mono text-sm text-muted">
            Système de design / page de démonstration
          </p>
          <h1 id="demo-titre" data-reveal className="mb-4 font-display text-4xl font-bold text-balance">
            Jetons, composants et mouvement
          </h1>
          <p data-reveal className="mb-8 max-w-2xl text-lg text-muted">
            Cette page présente chaque élément du système de design dans le thème actif. Utilisez le bouton de la barre de navigation
            pour passer du sombre au clair.
          </p>
          <div data-reveal className="flex flex-wrap gap-3">
            <Button href="#composants">
              Voir les composants <ArrowRight aria-hidden="true" size={18} />
            </Button>
            <Button href="#mouvement" variant="secondary">
              État du mouvement
            </Button>
          </div>
        </section>

        <Section id="couleurs" title="Couleurs">
          <ul className="m-0 grid list-none grid-cols-2 gap-4 p-0 sm:grid-cols-3 lg:grid-cols-5">
            {SWATCHES.map(([cls, name]) => (
              <li key={cls} data-reveal className="min-w-0 rounded-lg border border-border bg-bg-elevated p-3">
                <div className={`h-12 w-full rounded-md border border-border ${cls}`} aria-hidden="true" />
                <p className="mt-2 break-words text-sm">{name}</p>
                <p className="break-words font-mono text-xs text-muted">{cls}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="typographie" title="Typographie">
          <div className="grid gap-3">
            {TYPE_SCALE.map(([cls, label]) => (
              <p key={cls} data-reveal className={`m-0 break-words font-display ${cls}`}>
                {label}
              </p>
            ))}
            <p data-reveal className="m-0 font-mono text-sm text-muted">
              Police à chasse fixe : 0123456789
            </p>
          </div>
        </Section>

        <Section id="composants" title="Composants">
          <h3 className="mb-3 text-lg font-bold">Boutons</h3>
          <div className="mb-8 flex flex-wrap gap-3">
            <Button>Principal</Button>
            <Button variant="secondary">Secondaire</Button>
            <Button variant="ghost">Discret</Button>
            <Button href="#couleurs">Lien</Button>
            <Button disabled>Indisponible</Button>
          </div>

          <h3 className="mb-3 text-lg font-bold">Étiquettes d’état</h3>
          <div className="mb-8 flex flex-wrap gap-2">
            <Tag>Neutre</Tag>
            <Tag tone="accent">Accent</Tag>
            <Tag tone="success" icon={<Check size={14} />}>
              Succès
            </Tag>
            <Tag tone="info" icon={<Info size={14} />}>
              Information
            </Tag>
            <Tag tone="warning" icon={<TriangleAlert size={14} />}>
              Attention
            </Tag>
            <Tag tone="danger" icon={<OctagonAlert size={14} />}>
              Erreur
            </Tag>
          </div>

          <h3 className="mb-3 text-lg font-bold">Cartes et grille bento</h3>
          <BentoGrid>
            <BentoItem span={2}>
              <GlassCard data-reveal className="h-full">
                <h4 className="mb-2 text-xl font-bold">Carte vitrée</h4>
                <p className="m-0 text-muted">Fond et flou viennent des jetons de verre.</p>
              </GlassCard>
            </BentoItem>
            <BentoItem>
              <Card data-reveal className="h-full">
                <h4 className="mb-2 text-xl font-bold">Carte</h4>
                <p className="m-0 text-muted">Surface simple.</p>
              </Card>
            </BentoItem>
            <BentoItem>
              <Card data-reveal className="h-full shadow-halo">
                <h4 className="mb-2 text-xl font-bold">Halo</h4>
                <p className="m-0 text-muted">Ombre accent.</p>
              </Card>
            </BentoItem>
            <BentoItem span={4}>
              <Card data-reveal>
                <h4 className="mb-2 text-xl font-bold">Pleine largeur</h4>
                <p className="m-0 text-muted">Une tuile sur quatre colonnes, repliée en une colonne à 360&nbsp;px.</p>
              </Card>
            </BentoItem>
          </BentoGrid>
        </Section>

        <Section id="mouvement" title="Mouvement">
          <Card>
            <p className="m-0" role="status" aria-live="polite" data-testid="motion-state">
              {reduced
                ? 'Mouvement réduit : le fond étoilé est une image fixe et les apparitions sont désactivées.'
                : 'Mouvement actif : le fond étoilé dérive lentement et les blocs apparaissent en fondu.'}
            </p>
            <p className="mb-0 mt-3 text-sm text-muted">
              Pour tester l’état réduit, activez « Réduire les animations » dans les réglages du système.
            </p>
          </Card>
        </Section>
      </main>
    </div>
  );
}
