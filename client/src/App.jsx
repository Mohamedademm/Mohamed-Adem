import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { I18nProvider } from './i18n/I18nContext.jsx';
import { LANGS } from './i18n/langs.js';
import RootRedirect from './i18n/RootRedirect.jsx';
import { useT } from './i18n/useT.js';
import Layout from './layout/Layout.jsx';
import Seo from './seo/Seo.jsx';

// Toutes les pages sont chargees a la demande : chaque route a son chunk, le bundle initial reste minimal.
const Home = lazy(() => import('./pages/Home.jsx'));
const About = lazy(() => import('./pages/About.jsx'));
const Projects = lazy(() => import('./pages/Projects.jsx'));
const ProjectDetail = lazy(() => import('./pages/ProjectDetail.jsx'));
const Contact = lazy(() => import('./pages/Contact.jsx'));
const Resume = lazy(() => import('./pages/Resume.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));
// Administration : un seul chunk separe, hors Layout public, jamais lie depuis le site public.
const AdminRoutes = lazy(() => import('./admin/AdminRoutes.jsx'));
// Page de demonstration du design system : reservee au developpement (import dynamique garde par DEV,
// donc absente du build de production). Elle porte son propre cadre : hors de <Layout>.
const DesignDemo = import.meta.env.DEV ? lazy(() => import('./pages/DesignDemo.jsx')) : null;

/**
 * Attente de chunk : zone de statut annoncee aux lecteurs d'ecran (pas de <main> : Layout fournit le sien).
 * Squelette sans hauteur arbitraire ; tant qu'il est affiche, base.css masque le pied de page (il garde sa
 * place mais n'est pas visible : il n'est donc pas deplace sous les yeux quand le contenu arrive).
 */
function PageFallback() {
  const t = useT('common');
  return (
    <div role="status" aria-busy="true" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <span className="sr-only">{t('loading')}</span>
      <div aria-hidden="true" className="flex flex-col gap-4">
        <div className="h-10 w-2/3 animate-pulse rounded-md bg-surface motion-reduce:animate-none" />
        <div className="h-4 w-full max-w-prose animate-pulse rounded-md bg-surface motion-reduce:animate-none" />
        <div className="h-4 w-5/6 max-w-prose animate-pulse rounded-md bg-surface motion-reduce:animate-none" />
      </div>
    </div>
  );
}

const page = (el) => <Suspense fallback={<PageFallback />}>{el}</Suspense>;

/** Arbre public d'une langue : la langue vient de l'URL (/fr/..., /en/...), jamais d'un etat local. */
const LangShell = ({ lang }) => (
  <I18nProvider lang={lang}>
    <Layout />
  </I18nProvider>
);

const withI18n = (el) => <I18nProvider>{el}</I18nProvider>;

export default function App() {
  return (
    <Routes>
      <Route path="/admin/*" element={withI18n(page(<AdminRoutes />))} />
      <Route path="/" element={withI18n(page(<RootRedirect />))} />
      {LANGS.map((lang) => (
        <Route key={lang} path={lang} element={<LangShell lang={lang} />}>
          <Route index element={page(<Home />)} />
          <Route path="about" element={page(<About />)} />
          <Route path="projects" element={page(<Projects />)} />
          <Route path="projects/:slug" element={page(<ProjectDetail />)} />
          <Route path="contact" element={page(<Contact />)} />
          <Route path="resume" element={page(<Resume />)} />
          <Route path="*" element={page(<NotFound />)} />
        </Route>
      ))}
      {/* Chemin sans prefixe de langue : 404 noindex (langue memorisee, FR par defaut). */}
      <Route element={withI18n(<Layout />)}>
        <Route path="*" element={page(<NotFound />)} />
      </Route>
      {DesignDemo ? (
        <Route
          path="/design"
          element={withI18n(
            page(
              <>
                <Seo route="design" path="/design" noindex />
                <DesignDemo />
              </>,
            ),
          )}
        />
      ) : null}
    </Routes>
  );
}
