import { useEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import ThemeToggle from '../../components/ui/ThemeToggle.jsx';
import LanguageToggle from '../../i18n/LanguageToggle.jsx';
import { useT } from '../../i18n/useT.js';
import { useAuth } from '../context/AuthContext.jsx';

const LINKS = [
  { to: '/admin', key: 'nav.dashboard', end: true },
  { to: '/admin/projects', key: 'nav.projects' },
  { to: '/admin/messages', key: 'nav.messages' },
  { to: '/admin/content', key: 'nav.content', ns: 'adminContent' },
  { to: '/admin/cv', key: 'nav.cv', ns: 'adminContent' },
  { to: '/admin/backup', key: 'nav.backup', ns: 'adminContent' },
];

/** Robots : noindex, nofollow pour toute la zone admin (meta posee a l'affichage, retiree au depart). */
export function useAdminNoindex() {
  useEffect(() => {
    const removed = [...document.head.querySelectorAll('meta[name="robots"]')];
    removed.forEach((el) => el.remove());
    const meta = document.createElement('meta');
    meta.setAttribute('name', 'robots');
    meta.setAttribute('content', 'noindex, nofollow');
    meta.setAttribute('data-admin-robots', '');
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);
}

/** Cadre admin : pas de Starfield, pas de pied public, aucun lien vers l'admin depuis le site public. */
export default function AdminLayout() {
  const t = useT('admin');
  const tc = useT('adminContent');
  const { status, admin, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const mainRef = useRef(null);
  const first = useRef(true);
  useAdminNoindex();

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    // Une page qui a deja pris le focus (titre du tableau de bord, par exemple) n'est pas ecrasee.
    const active = document.activeElement;
    if (active && active !== document.body && mainRef.current?.contains(active)) return;
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  const signedIn = status === 'authenticated';
  const onLogout = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <a
        href="#contenu-admin"
        onClick={(e) => {
          e.preventDefault();
          mainRef.current?.focus();
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-contrast"
      >
        {t('skip')}
      </a>
      <header className="border-b border-border bg-bg-elevated">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <p className="font-semibold">{t('brand')}</p>
          {signedIn ? (
            <nav aria-label={t('nav.label')} className="flex flex-wrap gap-1">
              {LINKS.map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  end={l.end}
                  className="inline-flex min-h-touch items-center rounded-md px-3 text-sm text-muted hover:text-text aria-[current=page]:bg-surface aria-[current=page]:text-text"
                >
                  {(l.ns ? tc : t)(l.key)}
                </NavLink>
              ))}
            </nav>
          ) : null}
          <div className="ml-auto flex items-center gap-2">
            {signedIn ? <span className="hidden text-sm text-muted sm:inline">{admin?.email}</span> : null}
            <LanguageToggle />
            <ThemeToggle labelToLight={t('theme.toLight')} labelToDark={t('theme.toDark')} />
            {signedIn ? (
              <button
                type="button"
                onClick={onLogout}
                data-leaves-page
                className="inline-flex min-h-touch items-center rounded-full border border-border bg-surface px-4 text-sm font-medium hover:border-accent"
              >
                {t('logout')}
              </button>
            ) : null}
          </div>
        </div>
      </header>
      <main id="contenu-admin" ref={mainRef} tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 focus:outline-none sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
