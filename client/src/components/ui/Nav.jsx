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
  const [scrolled, setScrolled] = useState(false);

  // Au defilement : fond translucide + flou 15 px (ancien site). Ecouteur passif, une seule mise a jour d'etat par bascule.
  useEffect(() => {
    const onScroll = () => setScrolled((window.scrollY || 0) > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
    <nav
      aria-label={label}
      className={clsx(
        'w-full max-w-full border-b border-border transition-colors',
        scrolled ? 'bg-nav-sticky backdrop-blur-[15px]' : 'bg-nav',
      )}
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
        <a href={brandHref} className={clsx(linkCls, 'font-display font-bold')}>
          {brand}
        </a>
        <button
          ref={toggleRef}
          type="button"
          aria-expanded={open}
          aria-controls={menuId}
          aria-label={open ? closeLabel : openLabel}
          onClick={() => setOpen((v) => !v)}
          className="ml-auto inline-flex min-h-touch min-w-touch items-center justify-center rounded-md border border-border text-text md:hidden"
        >
          {open ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}
        </button>
        {/* DOM = ordre visuel aux deux echelles (aucun order-*) : marque, bouton (md:hidden), liste, actions.
            Sous md, menu ferme : marque, bouton et actions sur une ligne ; ouvert, la liste (pleine largeur) passe dessous. */}
        <ul
          id={menuId}
          className={clsx(
            'm-0 w-full list-none flex-col gap-1 p-0 pb-3 md:flex md:w-auto md:flex-row md:pb-0',
            open ? 'flex' : 'hidden',
          )}
        >
          {links.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                aria-current={l.href === currentHref ? 'page' : undefined}
                className={clsx(
                  linkCls,
                  // Soulignement de l'ancien site : 5 px, deplie au survol, fixe sur la page courante.
                  'md:px-2 lg:px-3', // a 768 px, px-3 renvoyait les boutons a la ligne
                  'relative after:absolute after:inset-x-3 after:bottom-0 after:h-[5px] after:origin-left after:rounded after:bg-accent after:transition-transform motion-reduce:after:transition-none',
                  l.href === currentHref ? 'nav-link-active after:scale-x-100' : 'after:scale-x-0 hover:after:scale-x-100',
                )}
                onClick={() => setOpen(false)}
              >
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="ml-auto flex items-center gap-2 md:ml-0">{actions}</div>
      </div>
    </nav>
  );
}
