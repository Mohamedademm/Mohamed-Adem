import { selectSkills } from '../../content/site.js';
import { useT } from '../../i18n/useT.js';
import Section from '../ui/Section.jsx';
import { FALLBACK_SKILLS } from './skills.js';

const monogram = (label) => label.replace(/[^A-Za-z0-9+#]/g, '').slice(0, 2).toUpperCase();

/**
 * Grille de pastilles bordees violet (ancien "Professional Skillset" / "Tools I use").
 * group = 'skill' | 'tool'. Libelle toujours visible (l'ancien site n'avait que des icones, sans nom accessible).
 * Liste vide dans la base : repli sur FALLBACK_SKILLS (a confirmer par Mohamed).
 */
export default function SkillGrid({ site, group }) {
  const t = useT('aboutV2');
  let items = selectSkills(site, group);
  if ((site?.skills ?? []).length === 0) items = selectSkills({ skills: FALLBACK_SKILLS }, group);
  if (items.length === 0) return null;
  const name = group === 'tool' ? 'tools' : 'skillset';
  return (
    <Section data-section={name} id={`about-${name}`} title={t(`${name}.title`)}>
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-3 p-0">
        {items.map((s) => (
          <li
            key={s.id}
            data-reveal
            className="flex min-w-0 flex-col items-center gap-2 rounded-xs bg-surface/40 p-3 text-center shadow-card transition-transform duration-slow ease-out [border:var(--border-tech)] motion-safe:hover:scale-105"
          >
            <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center font-display text-xl font-bold text-accent">
              {monogram(s.label)}
            </span>
            <span className="text-sm [overflow-wrap:anywhere]">{s.label}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}
