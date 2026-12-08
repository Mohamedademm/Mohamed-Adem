import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';

/**
 * Charge une ressource admin : { status: loading|ready|error, data, networkError, reload }.
 * Un 401 deconnecte la session (RequireAdmin redirige) ; aucune donnee n'est stockee hors de l'etat React.
 */
export function useAdminData(load, deps) {
  const { handleApiError } = useAuth();
  const [state, setState] = useState({ status: 'loading', data: null, networkError: false });
  const [tick, setTick] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    const ctrl = new AbortController();
    setState((s) => ({ ...s, status: 'loading' }));
    loadRef
      .current(ctrl.signal)
      .then((data) => !ctrl.signal.aborted && setState({ status: 'ready', data, networkError: false }))
      .catch((err) => {
        if (ctrl.signal.aborted) return;
        if (handleApiError(err)) return;
        setState({ status: 'error', data: null, networkError: err?.status === 0 });
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, handleApiError, ...deps]);

  const reload = useCallback(() => setTick((n) => n + 1), []);
  return { ...state, reload };
}
