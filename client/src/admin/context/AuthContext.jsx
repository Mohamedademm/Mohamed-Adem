import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { adminApi } from '../../api/admin.js';
import '../registerLocales.js';

/** status : 'loading' (me en cours) | 'authenticated' | 'anonymous'. Etat en memoire seulement (aucun stockage). */
const AuthContext = createContext(null);

const ANON = { status: 'anonymous', admin: null };

export function AuthProvider({ children, api = adminApi }) {
  const [state, setState] = useState({ status: 'loading', admin: null });
  // true apres un 401 en cours d'usage : le login affiche common.sessionExpired (jamais apres un logout volontaire).
  const [expired, setExpired] = useState(false);
  const alive = useRef(true);
  // Brouillon de formulaire : memoire seulement (useRef), jamais de stockage navigateur, vide a la deconnexion volontaire.
  const draft = useRef(null);

  useEffect(() => {
    alive.current = true;
    const ctrl = new AbortController();
    api
      .me({ signal: ctrl.signal })
      .then((r) => alive.current && setState(r?.admin ? { status: 'authenticated', admin: { email: String(r.admin.email) } } : ANON))
      .catch(() => alive.current && !ctrl.signal.aborted && setState(ANON));
    return () => {
      alive.current = false;
      ctrl.abort();
    };
  }, [api]);

  /** Leve l'erreur normalisee (l'ecran de login affiche un message generique, quel que soit le motif). */
  const login = useCallback(
    async (email, password) => {
      const r = await api.login(email, password);
      setExpired(false);
      setState({ status: 'authenticated', admin: { email: String(r?.admin?.email ?? email) } });
    },
    [api],
  );

  /** Efface l'etat cote client meme si le serveur est injoignable (le cookie expirera de lui-meme). */
  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      /* session locale videe quoi qu'il arrive */
    }
    draft.current = null;
    if (alive.current) {
      setExpired(false);
      setState(ANON);
    }
  }, [api]);

  /** A appeler quand une requete admin echoue : un 401 = session expiree -> deconnexion (RequireAdmin redirige). */
  const handleApiError = useCallback((err) => {
    if (err?.status === 401) {
      if (alive.current) {
        setExpired(true);
        setState(ANON);
      }
      return true;
    }
    return false;
  }, []);

  /** Garde (en memoire) le contenu d'un formulaire perdu a cause d'une session expiree. */
  const saveDraft = useCallback((key, values) => {
    draft.current = { key, values };
  }, []);
  /** Rend le brouillon s'il correspond a la cle demandee (sans l'effacer : sur a l'init double de StrictMode). */
  const peekDraft = useCallback((key) => (draft.current?.key === key ? draft.current.values : null), []);
  const clearDraft = useCallback(() => {
    draft.current = null;
  }, []);

  const value = useMemo(
    () => ({ ...state, expired, login, logout, handleApiError, saveDraft, peekDraft, clearDraft }),
    [state, expired, login, logout, handleApiError, saveDraft, peekDraft, clearDraft],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit etre utilise dans <AuthProvider>');
  return ctx;
}
