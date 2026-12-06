import clsx from 'clsx';
import { useT } from '../../i18n/useT.js';

/** Groupe de boutons a bascule (aria-pressed) ; ordre de tabulation naturel, Espace/Entree pour basculer. */
export default function TechFilter({ techs, selected, onToggle, onReset }) {
  const t = useT('projects');
  return (
    <div role="group" aria-labelledby="tech-filter-label" className="mb-6">
      <p id="tech-filter-label" className="mb-2 text-sm font-semibold text-muted">
        {t('filter.label')}
      </p>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {techs.map((tech) => {
          const on = selected.includes(tech);
          return (
            <li key={tech}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onToggle(tech)}
                className={clsx(
                  'inline-flex min-h-touch items-center rounded-full border px-4 text-sm font-medium transition-colors duration-fast motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                  on ? 'border-accent bg-accent text-accent-contrast' : 'border-border bg-surface text-text hover:border-accent',
                )}
              >
                {on ? (
                  <span aria-hidden="true" className="mr-1">
                    ✓
                  </span>
                ) : null}
                {tech}
              </button>
            </li>
          );
        })}
        {selected.length > 0 ? (
          <li>
            <button
              type="button"
              onClick={onReset}
              className="inline-flex min-h-touch items-center rounded-full px-4 text-sm font-medium text-accent underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {t('filter.reset')}
            </button>
          </li>
        ) : null}
      </ul>
    </div>
  );
}
