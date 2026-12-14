import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useT } from '../i18n/useT.js';
import AdminLayout from './components/AdminLayout.jsx';
import RequireAdmin from './components/RequireAdmin.jsx';
import { AuthProvider } from './context/AuthContext.jsx';

// Les pages (T5.3 / T5.4) sont decouvertes par convention : ./pages/<Nom>/index.jsx (export par defaut).
// Tant qu'une page n'existe pas, un espace reserve s'affiche ; aucune edition de ce fichier n'est requise.
const modules = import.meta.glob('./pages/*/index.jsx');

function Pending() {
  const t = useT('admin');
  return <p className="text-muted">{t('common.pending')}</p>;
}

const pageFor = (name) => {
  const loader = modules[`./pages/${name}/index.jsx`];
  return loader ? lazy(loader) : Pending;
};

const Login = pageFor('Login');
const Dashboard = pageFor('Dashboard');
const Projects = pageFor('Projects');
const Messages = pageFor('Messages');
const Content = pageFor('Content');
const Cv = pageFor('Cv'); // T9.11 : pages/Cv/index.jsx
const Backup = pageFor('Backup'); // T9.11 : pages/Backup/index.jsx

function Fallback() {
  const t = useT('admin');
  return (
    <div role="status" aria-busy="true" className="p-8 text-muted">
      {t('common.loading')}
    </div>
  );
}

/** Point d'entree unique du chunk admin : session, cadre, garde, pages. Monte sous /admin/*. */
export default function AdminRoutes() {
  return (
    <AuthProvider>
      <Suspense fallback={<Fallback />}>
        <Routes>
          <Route element={<AdminLayout />}>
            <Route path="login" element={<Login />} />
            <Route element={<RequireAdmin />}>
              <Route index element={<Dashboard />} />
              <Route path="projects/*" element={<Projects />} />
              <Route path="messages/*" element={<Messages />} />
              <Route path="content/*" element={<Content />} />
              <Route path="cv/*" element={<Cv />} />
              <Route path="backup/*" element={<Backup />} />
            </Route>
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </AuthProvider>
  );
}
