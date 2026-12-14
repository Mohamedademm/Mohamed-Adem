import clsx from 'clsx';

const base =
  'inline-flex min-h-touch min-w-touch items-center justify-center border gap-2 rounded-md px-5 py-2 font-body text-base font-semibold ' +
  'transition-colors duration-fast ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

const variants = {
  primary: 'border-transparent bg-button text-white hover:bg-button-hover hover:shadow-halo',
  secondary: 'border-border bg-surface text-text hover:border-accent',
  ghost: 'border-transparent bg-transparent text-text hover:bg-surface',
};

/** Rendu en <a> si `href`, sinon <button>. Un lien desactive n'est ni focusable ni activable. */
export default function Button({
  href,
  variant = 'primary',
  disabled = false,
  type = 'button',
  className,
  children,
  onClick,
  ...rest
}) {
  const cls = clsx(base, variants[variant], disabled && 'cursor-not-allowed opacity-50 hover:shadow-none', className);

  if (href !== undefined) {
    const handle = (e) => {
      if (disabled) {
        e.preventDefault();
        return;
      }
      onClick?.(e);
    };
    return (
      <a
        {...rest}
        href={disabled ? undefined : href}
        role={disabled ? 'link' : undefined}
        aria-disabled={disabled || undefined}
        tabIndex={disabled ? -1 : undefined}
        className={cls}
        onClick={handle}
      >
        {children}
      </a>
    );
  }
  return (
    <button {...rest} type={type} disabled={disabled} className={cls} onClick={onClick}>
      {children}
    </button>
  );
}
