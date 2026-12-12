import { useEffect, useId, useRef, useState } from 'react';
import clsx from 'clsx';
import { Menu, X } from 'lucide-react';

/** Navigation : liens en ligne des md ; en dessous, menu replie pilote par un bouton aria-expanded. Echap ferme. */
export default function Nav({
  brand,
  brandHref = '/',
  links = [],
  label = 'Navigation principale',
  openLabel = 'Ouvrir le menu',
  closeLabel = 'Fermer le menu',
  currentHref,
  actions,
}) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const toggleRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const linkCls =
    'inline-flex min-h-touch items-center rounded-md px-3 text-base text-text hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus';

  return (
    <nav aria-label={label} className="w-full max-w-full border-b border-border bg-bg-elevated">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
        <a href={brandHref} className={clsx(linkCls, 'font-display font-bold')}>
          {brand}
        </a>
        {/* DOM = ordre visuel a md (marque, liens, actions). Sous md, order-last place le menu replie sous la barre. */}
        <ul
          id={menuId}
          className={clsx(
            'order-last m-0 w-full list-none flex-col gap-1 p-0 pb-3 md:order-none md:flex md:w-auto md:flex-row md:pb-0',
            open ? 'flex' : 'hidden',
          )}
        >
          {links.map((l) => (
            <li key={l.href}>
              <a href={l.href} aria-current={l.href === currentHref ? 'page' : undefined} className={linkCls} onClick={() => setOpen(false)}>
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-2">
          {actions}
          <button
            ref={toggleRef}
            type="button"
            aria-expanded={open}
            aria-controls={menuId}
            aria-label={open ? closeLabel : openLabel}
            onClick={() => setOpen((v) => !v)}
            className="inline-flex min-h-touch min-w-touch items-center justify-center rounded-md border border-border text-text md:hidden"
          >
            {open ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}
          </button>
        </div>
      </div>
    </nav>
  );
}
