import clsx from 'clsx';

/** Grille bento : 1 colonne a 360 px, 2 puis 4 colonnes ensuite ; min-w-0 empeche tout debordement horizontal. */
export function BentoGrid({ as: Tag = 'div', className, children, ...rest }) {
  return (
    <Tag {...rest} className={clsx('grid w-full min-w-0 max-w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4', className)}>
      {children}
    </Tag>
  );
}

const spans = { 1: '', 2: 'sm:col-span-2', 4: 'sm:col-span-2 lg:col-span-4' };

export function BentoItem({ as: Tag = 'div', span = 1, className, children, ...rest }) {
  return (
    <Tag {...rest} className={clsx('min-w-0', spans[span], className)}>
      {children}
    </Tag>
  );
}

export default BentoGrid;
