import clsx from 'clsx';

const tones = {
  neutral: 'border-border text-muted',
  accent: 'border-accent text-accent',
  success: 'border-success text-success',
  warning: 'border-warning text-warning',
  danger: 'border-danger text-danger',
  info: 'border-info text-info',
};

/** Etiquette : le texte porte le sens (la couleur seule ne suffit jamais) ; icone optionnelle decorative. */
export default function Tag({ tone = 'neutral', icon, className, children }) {
  return (
    <span className={clsx('inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium', tones[tone], className)}>
      {icon ? <span aria-hidden="true">{icon}</span> : null}
      {children}
    </span>
  );
}
