import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useT } from '../../i18n/useT.js';

/** Garde de routes : sans session -> /admin/login (la destination n'est jamais mise dans l'URL). */
export default function RequireAdmin({ children }) {
  const { status } = useAuth();
  const t = useT('admin');
  if (status === 'loading') {
    return (
      <div role="status" aria-busy="true" className="p-8 text-muted">
        {t('common.loading')}
      </div>
    );
  }
  if (status !== 'authenticated') return <Navigate to="/admin/login" replace />;
  return children ?? <Outlet />;
}
