import clsx from 'clsx';

export default function Card({ as: Tag = 'div', className, children, ...rest }) {
  return (
    <Tag {...rest} className={clsx('min-w-0 rounded-lg border border-border bg-surface p-6 shadow-card transition-shadow duration-slow ease-out hover:shadow-card-hover', className)}>
      {children}
    </Tag>
  );
}
