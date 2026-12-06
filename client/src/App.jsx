import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { I18nProvider } from './i18n/I18nContext.jsx';
import Layout from './layout/Layout.jsx';
import About from './pages/About.jsx';
import Contact from './pages/Contact.jsx';
import Home from './pages/Home.jsx';
import NotFound from './pages/NotFound.jsx';
import ProjectDetail from './pages/ProjectDetail.jsx';
import Projects from './pages/Projects.jsx';
import Seo from './seo/Seo.jsx';

// Page de demonstration chargee a la demande : GSAP et le design system restent hors du bundle initial.
// Elle porte son propre cadre (Nav, Starfield, main) : elle est donc hors de <Layout>.
const DesignDemo = lazy(() => import('./pages/DesignDemo.jsx'));

export default function App() {
  return (
    <I18nProvider>
      <Suspense fallback={<main aria-busy="true" />}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/projects/:slug" element={<ProjectDetail />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route
            path="/design"
            element={
              <>
                <Seo route="design" path="/design" noindex />
                <DesignDemo />
              </>
            }
          />
        </Routes>
      </Suspense>
    </I18nProvider>
  );
}
