import { useEffect, useRef } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import Starfield from '../components/fx/Starfield.jsx';
import Nav from '../components/ui/Nav.jsx';
import RouteErrorBoundary from '../components/ui/RouteErrorBoundary.jsx';
import ThemeToggle from '../components/ui/ThemeToggle.jsx';
import LanguageToggle from '../i18n/LanguageToggle.jsx';
import { splitLangPath } from '../i18n/paths.js';
import { useLocalePath } from '../i18n/useLocalePath.js';
import { useT } from '../i18n/useT.js';
import Footer from './Footer.jsx';

const LINKS = [
  { href: '/', key: 'nav.home' },
  { href: '/about', key: 'nav.about' },
  { href: '/projects', key: 'nav.projects' },
  { href: '/contact', key: 'nav.contact' },
  { href: '/resume', key: 'nav.resume' },
];

/** "/en/projects/xyz/" -> "/projects" : le lien parent reste "page courante" (chemin logique, langue retiree). */
export const currentSection = (fullPathname) => {
  const { rest: pathname } = splitLangPath(fullPathname);
  const match = LINKS.find((l) => l.href !== '/' && (pathname === l.href || pathname.startsWith(`${l.href}/`)));
  return match ? match.href : pathname === '/' ? '/' : undefined;
};

/** Cadre commun : lien d'evitement, fond etoile, navigation, contenu (main#contenu), pied de page. */
export default function Layout() {
  const t = useT('common');
  const lp = useLocalePath();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const section = currentSection(pathname);
  const mainRef = useRef(null);
  const first = useRef(true);

  // SPA : apres un changement de route, le focus et le defilement repartent du contenu.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo?.(0, 0);
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  // Nav (design system) rend des <a href> : on route les liens internes sans rechargement.
  const onHeaderClick = (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest?.('a[href]');
    if (!a || a.target || a.hasAttribute('download')) return;
    const url = new URL(a.href, window.location.href);
    if (url.origin !== window.location.origin) return;
    e.preventDefault();
    navigate(`${url.pathname}${url.search}${url.hash}`);
  };

  const skip = (e) => {
    e.preventDefault();
    mainRef.current?.focus();
  };

  return (
    <>
      <a
        href="#contenu"
        onClick={skip}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:inline-flex focus:min-h-touch focus:items-center focus:rounded-md focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-contrast"
      >
        {t('skip')}
      </a>
      <Starfield />
      <div className="flex min-h-screen flex-col">
        <header onClick={onHeaderClick} className="sticky top-0 z-40">
          <Nav
            brand={
              // Sous sm, le nom complet repousse les boutons sur une 2e ligne : logo "BM." genere en CSS (compte dans le
              // nom accessible, absent du texte indexe), nom toujours annonce.
              <span className="max-sm:before:content-['BM.']">
                <span className="max-sm:sr-only">{t('brand')}</span>
              </span>
            }
            label={t('nav.label')}
            openLabel={t('nav.open')}
            closeLabel={t('nav.close')}
            brandHref={lp('/')}
            links={LINKS.map((l) => ({ href: lp(l.href), label: t(l.key) }))}
            currentHref={section ? lp(section) : undefined}
            actions={
              <>
                <LanguageToggle />
                <ThemeToggle labelToLight={t('theme.toLight')} labelToDark={t('theme.toDark')} />
              </>
            }
          />
        </header>
        <main id="contenu" ref={mainRef} tabIndex={-1} className="flex-1 focus:outline-none">
          {/* Une page en erreur n'efface pas la navigation ni le pied de page. */}
          <RouteErrorBoundary lang={splitLangPath(pathname).lang} resetKey={pathname}>
            <Outlet />
          </RouteErrorBoundary>
        </main>
        <Footer />
      </div>
    </>
  );
}
