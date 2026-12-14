import clsx from 'clsx';

/** Carte vitree : fond et flou viennent des jetons --glass-bg / --glass-blur. */
export default function GlassCard({ as: Tag = 'div', className, children, ...rest }) {
  return (
    <Tag
      {...rest}
      className={clsx(
        'min-w-0 rounded-lg border border-border bg-[var(--glass-bg)] p-6 shadow-card backdrop-blur-[var(--glass-blur)]',
        className,
      )}
    >
      {children}
    </Tag>
  );
}
