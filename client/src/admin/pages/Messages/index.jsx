import { useEffect, useRef, useState } from 'react';
import Button from '../../../components/ui/Button.jsx';
import GlassCard from '../../../components/ui/GlassCard.jsx';
import Tag from '../../../components/ui/Tag.jsx';
import { adminApi } from '../../../api/admin.js';
import { useT } from '../../../i18n/useT.js';
import { useAuth } from '../../context/AuthContext.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import { LoadState, safeMailto, useFormatDate } from './shared.jsx';
import { useAdminData } from './useAdminData.js';

const PAGE_SIZE = 10;

/** Detail d'un message : tout est rendu en TEXTE (jamais de HTML), retours a la ligne conserves par CSS. */
function Detail({ message, onToggle, onDelete, busy, headingRef }) {
  const t = useT('admin');
  const fmt = useFormatDate();
  const mailto = safeMailto(message.email);
  return (
    <GlassCard as="article" aria-labelledby="message-subject" className="min-w-0">
      <h2 id="message-subject" ref={headingRef} tabIndex={-1} className="break-words font-display text-xl font-semibold focus:outline-none">
        {String(message.subject)}
      </h2>
      <dl className="mt-3 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
        <dt className="text-muted">{t('messages.from')}</dt>
        <dd className="m-0 min-w-0 break-words">
          {String(message.name)}{' '}
          {mailto ? (
            <a href={mailto} className="text-accent underline underline-offset-4">
              {String(message.email)}
            </a>
          ) : (
            <span>{String(message.email)}</span>
          )}
        </dd>
        <dt className="text-muted">{t('messages.date')}</dt>
        <dd className="m-0">{fmt(message.createdAt)}</dd>
      </dl>
      <p data-testid="message-body" className="mt-4 whitespace-pre-wrap break-words">
        {String(message.body)}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button variant="secondary" disabled={busy} onClick={() => onToggle(message)}>
          {message.read ? t('messages.markUnread') : t('messages.markRead')}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={() => onDelete(message)} className="border-danger text-danger hover:border-danger">
          {t('common.delete')}
        </Button>
      </div>
    </GlassCard>
  );
}

export default function Messages() {
  const t = useT('admin');
  const fmt = useFormatDate();
  const { handleApiError } = useAuth();
  // La page et la selection vivent dans l'etat React : aucune donnee de message dans l'URL ni le stockage.
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const headingRef = useRef(null);
  const { status, data, networkError, reload } = useAdminData(
    (signal) => adminApi.get(`/api/messages?page=${page}&limit=${PAGE_SIZE}`, { signal }),
    [page],
  );

  const messages = data?.messages ?? [];
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const selected = messages.find((m) => m.id === selectedId) ?? null;

  useEffect(() => {
    if (selectedId) headingRef.current?.focus();
  }, [selectedId]);

  // Page hors bornes (apres suppressions) : retour a la derniere page existante.
  useEffect(() => {
    if (status === 'ready' && page > pages) setPage(pages);
  }, [status, page, pages]);

  const run = async (fn, setError = setActionError) => {
    setBusy(true);
    setActionError(false);
    try {
      await fn();
      return true;
    } catch (err) {
      if (!handleApiError(err)) setError(true);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const onToggle = async (m) => {
    const ok = await run(() => adminApi.patch(`/api/messages/${m.id}`, { read: !m.read }));
    if (ok) reload();
  };

  const onConfirmDelete = async () => {
    const id = toDelete.id;
    setDeleteError(false);
    const ok = await run(() => adminApi.del(`/api/messages/${id}`), setDeleteError);
    // Echec : le dialogue reste ouvert et porte le message (visible pres du bouton, meme a 360 px).
    if (ok) {
      setToDelete(null);
      setSelectedId(null);
      reload();
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-semibold">{t('messages.title')}</h1>
      {actionError ? (
        <p role="alert" className="rounded-md border border-danger px-3 py-2 text-danger">
          <span aria-hidden="true">! </span>
          {t('common.error')}
        </p>
      ) : null}
      {status !== 'ready' && !data ? (
        <LoadState status={status} networkError={networkError} onRetry={reload} />
      ) : messages.length === 0 ? (
        <p className="text-muted">{t('messages.empty')}</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="min-w-0">
            <ul className="space-y-2 p-0" aria-label={t('messages.title')} aria-busy={status === 'loading'}>
              {messages.map((m) => (
                <li key={m.id} className="list-none">
                  <button
                    type="button"
                    onClick={() => setSelectedId(m.id)}
                    aria-current={m.id === selectedId ? 'true' : undefined}
                    className="block min-h-touch w-full rounded-md border border-border bg-surface p-3 text-left hover:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus aria-[current=true]:border-accent"
                  >
                    <span className="flex flex-wrap items-center gap-2">
                      <Tag tone={m.read ? 'neutral' : 'accent'} icon={m.read ? '✓' : '●'}>
                        {m.read ? t('messages.read') : t('messages.unread')}
                      </Tag>
                      <span className={m.read ? 'min-w-0 break-words' : 'min-w-0 break-words font-semibold'}>{String(m.subject)}</span>
                    </span>
                    <span className="mt-1 block break-words text-sm text-muted">
                      {String(m.name)} · {fmt(m.createdAt)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <nav aria-label={t('common.page')} className="mt-4 flex flex-wrap items-center gap-3">
              <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                {t('common.previous')}
              </Button>
              <span aria-live="polite" data-testid="page-indicator">
                {t('common.page')} {page} / {pages}
              </span>
              <Button variant="secondary" disabled={page >= pages} onClick={() => setPage((p) => Math.min(pages, p + 1))}>
                {t('common.next')}
              </Button>
            </nav>
          </div>
          {selected ? <Detail message={selected} busy={busy} headingRef={headingRef} onToggle={onToggle} onDelete={setToDelete} /> : null}
        </div>
      )}
      {toDelete ? (
        <ConfirmDialog
          title={t('messages.deleteTitle')}
          body={t('messages.deleteBody')}
          confirmLabel={t('common.delete')}
          cancelLabel={t('common.cancel')}
          busy={busy}
          error={deleteError ? t('common.deleteError') : null}
          onConfirm={onConfirmDelete}
          onCancel={() => {
            setDeleteError(false);
            setToDelete(null);
          }}
        />
      ) : null}
    </div>
  );
}
