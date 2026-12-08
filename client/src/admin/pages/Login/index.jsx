import { useEffect, useId, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import Button from '../../../components/ui/Button.jsx';
import GlassCard from '../../../components/ui/GlassCard.jsx';
import { useT } from '../../../i18n/useT.js';
import { useAuth } from '../../context/AuthContext.jsx';

const FIELD =
  'mt-1 block min-h-touch w-full rounded-md border border-border bg-surface px-3 py-2 text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

/**
 * Connexion. Un seul message d'echec, quel que soit le motif (identifiant inconnu, mot de passe errone,
 * limitation, erreur serveur) : rien ne revele l'existence du compte. Seule une panne reseau est distinguee.
 */
export default function Login() {
  const t = useT('admin');
  const { status, login, expired } = useAuth();
  const emailId = useId();
  const passwordId = useId();
  const errorId = useId();
  const summaryRef = useRef(null);
  const emailRef = useRef(null);
  const [missing, setMissing] = useState([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  // Region live montee VIDE puis remplie apres le montage : c'est l'insertion du texte qui est annoncee.
  const showExpired = expired && !error && missing.length === 0;
  const [expiredText, setExpiredText] = useState('');
  useEffect(() => {
    setExpiredText(showExpired ? t('common.sessionExpired') : '');
  }, [showExpired, t]);

  if (status === 'authenticated') return <Navigate to="/admin" replace />;

  const onSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    // Validation maison (sans required natif) : resume d'erreurs, aria-invalid, focus sur le resume.
    const absent = [];
    if (email.trim() === '') absent.push('email');
    if (password === '') absent.push('password');
    setMissing(absent);
    if (absent.length > 0) {
      setError(null);
      setTimeout(() => summaryRef.current?.focus(), 0);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setPassword('');
      setError(err?.status === 0 ? 'login.errorNetwork' : 'login.error');
      emailRef.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <GlassCard as="section" aria-labelledby="login-title">
        <h1 id="login-title" className="font-display text-2xl font-semibold">
          {t('login.title')}
        </h1>
        {/* Region live toujours presente : l'erreur y est annoncee a l'apparition du texte. */}
        <p role="status" className={expiredText ? 'mt-4 rounded-md border border-border bg-surface px-3 py-2' : 'm-0'}>
          {expiredText ? (
            <>
              <span aria-hidden="true">i </span>
              {expiredText}
            </>
          ) : null}
        </p>
        <div ref={summaryRef} tabIndex={-1} id={errorId} role="alert" aria-live="assertive" className="mt-4 outline-none empty:hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus">
          {missing.length > 0 ? (
            <div className="rounded-md border border-danger px-3 py-2">
              <p className="m-0 font-semibold text-danger">
                <span aria-hidden="true">! </span>
                {t('common.errorSummary')}
              </p>
              <ul className="mb-0 mt-2 list-none p-0">
                {missing.map((k) => (
                  <li key={k}>
                    <a
                      href={`#${k === 'email' ? emailId : passwordId}`}
                      className="inline-flex min-h-touch items-center underline"
                      onClick={(e) => {
                        e.preventDefault();
                        document.getElementById(k === 'email' ? emailId : passwordId)?.focus();
                      }}
                    >
                      {t(k === 'email' ? 'login.errorEmailRequired' : 'login.errorPasswordRequired')}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {error ? (
            <p className="m-0 rounded-md border border-danger px-3 py-2 text-danger">
              <span aria-hidden="true">! </span>
              {t(error)}
            </p>
          ) : null}
        </div>
        <form onSubmit={onSubmit} noValidate className="mt-4 space-y-4" aria-describedby={error || missing.length > 0 ? errorId : undefined}>
          <div>
            <label htmlFor={emailId} className="text-sm font-medium">
              {t('login.email')}
            </label>
            <input
              ref={emailRef}
              id={emailId}
              name="email"
              type="email"
              autoComplete="username"
              maxLength={200}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={error || missing.includes('email') ? 'true' : undefined}
              className={FIELD}
            />
          </div>
          <div>
            <label htmlFor={passwordId} className="text-sm font-medium">
              {t('login.password')}
            </label>
            <input
              id={passwordId}
              name="password"
              type="password"
              autoComplete="current-password"
              maxLength={200}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={error || missing.includes('password') ? 'true' : undefined}
              className={FIELD}
            />
          </div>
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? t('login.submitting') : t('login.submit')}
          </Button>
        </form>
      </GlassCard>
    </div>
  );
}
