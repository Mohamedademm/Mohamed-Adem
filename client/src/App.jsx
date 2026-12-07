import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { I18nProvider } from './i18n/I18nContext.jsx';
import { useT } from './i18n/useT.js';
import Layout from './layout/Layout.jsx';
import Seo from './seo/Seo.jsx';

// Toutes les pages sont chargees a la demande : chaque route a son chunk, le bundle initial reste minimal.
const Home = lazy(() => import('./pages/Home.jsx'));
const About = lazy(() => import('./pages/About.jsx'));
const Projects = lazy(() => import('./pages/Projects.jsx'));
const ProjectDetail = lazy(() => import('./pages/ProjectDetail.jsx'));
const Contact = lazy(() => import('./pages/Contact.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));
// Page de demonstration du design system : reservee au developpement (import dynamique garde par DEV,
// donc absente du build de production). Elle porte son propre cadre : hors de <Layout>.
const DesignDemo = import.meta.env.DEV ? lazy(() => import('./pages/DesignDemo.jsx')) : null;

/** Attente de chunk : zone de statut annoncee aux lecteurs d'ecran (pas de <main> : Layout fournit le sien). */
function PageFallback() {
  const t = useT('common');
  return (
    <div role="status" aria-busy="true" className="min-h-[50vh] p-8 text-muted">
      <span className="sr-only">{t('loading')}</span>
    </div>
  );
}

const page = (el) => <Suspense fallback={<PageFallback />}>{el}</Suspense>;

export default function App() {
  return (
    <I18nProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={page(<Home />)} />
          <Route path="/about" element={page(<About />)} />
          <Route path="/projects" element={page(<Projects />)} />
          <Route path="/projects/:slug" element={page(<ProjectDetail />)} />
          <Route path="/contact" element={page(<Contact />)} />
          <Route path="*" element={page(<NotFound />)} />
        </Route>
        {DesignDemo ? (
          <Route
            path="/design"
            element={page(
              <>
                <Seo route="design" path="/design" noindex />
                <DesignDemo />
              </>,
            )}
          />
        ) : null}
      </Routes>
    </I18nProvider>
  );
}
