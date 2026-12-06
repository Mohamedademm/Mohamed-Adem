import { useId } from 'react';
import clsx from 'clsx';

export default function Section({ title, id, className, children, ...rest }) {
  const auto = useId();
  const headingId = title ? `${id ?? auto}-title` : undefined;
  return (
    <section {...rest} id={id} aria-labelledby={headingId} className={clsx('mx-auto w-full max-w-6xl px-4 py-12 sm:px-6', className)}>
      {title ? (
        <h2 id={headingId} className="mb-6 font-display text-xl font-bold">
          {title}
        </h2>
      ) : null}
      {children}
    </section>
  );
}
