import { useCallback, useEffect, useRef, useState } from 'react';
import Button from '../../../components/ui/Button.jsx';
import GlassCard from '../../../components/ui/GlassCard.jsx';
import Tag from '../../../components/ui/Tag.jsx';
import { useT } from '../../../i18n/useT.js';
import { adminApi } from '../../../api/admin.js';
import { useAuth } from '../../context/AuthContext.jsx';
import ConfirmDialog from '../Messages/ConfirmDialog.jsx';
import { LoadState } from '../Messages/shared.jsx';
import { useAdminData } from '../Messages/useAdminData.js';
import { MAX_CV_BYTES, fill, saveBlob, shortSha, useFormatDay, useFormatSize } from './files.js';

const load = async (signal) => {
  const r = await adminApi.get('/api/cv/admin', { signal });
  return Array.isArray(r?.items) ? r.items : [];
};

const TONES = { draft: 'warning', published: 'success', archived: 'neutral' };
const fileUrl = (id, download) => `/api/cv/admin/${encodeURIComponent(id)}/file${download ? '?download=1' : ''}`;
const isPdf = (f) => f.type === 'application/pdf' || (f.type === '' && /\.pdf$/i.test(f.name));

/** Apercu d'une version : le PDF est lu avec la session puis affiche depuis une URL locale (blob:), jamais publique. */
function Preview({ id, label }) {
  const t = useT('adminCv');
  const [state, setState] = useState({ id: null, url: null, error: false });
  useEffect(() => {
    const ctrl = new AbortController();
    let made = null;
    adminApi
      .download(fileUrl(id), { signal: ctrl.signal })
      .then((blob) => {
        if (ctrl.signal.aborted) return;
        made = URL.createObjectURL(blob);
        setState({ id, url: made, error: false });
      })
      .catch(() => !ctrl.signal.aborted && setState({ id, url: null, error: true }));
    return () => {
      ctrl.abort();
      if (made) URL.revokeObjectURL(made);
    };
  }, [id]);

  if (state.id !== id) {
    return (
      <p role="status" aria-busy="true" className="text-muted">
        {t('preview.loading')}
      </p>
    );
  }
  if (state.error) return <p className="text-danger">{t('preview.error')}</p>;
  return (
    <object type="application/pdf" data={state.url} aria-label={label} className="h-[70vh] w-full rounded-md border border-border">
      <p className="p-4">
        {t('preview.fallback')}{' '}
        <a href={state.url} target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-4">
          {t('preview.open')}
        </a>
      </p>
    </object>
  );
}

export default function Cv() {
  const t = useT('adminCv');
  const tAdmin = useT('admin');
  const day = useFormatDay();
  const size = useFormatSize();
  const { handleApiError } = useAuth();
  const { status, data, networkError, reload } = useAdminData(load, []);
  const [selectedId, setSelectedId] = useState(null);
  const [notice, setNotice] = useState(null); // { kind: 'status' | 'alert', text }
  const [busy, setBusy] = useState(false);
  const [confirmedId, setConfirmedId] = useState(null); // id de la version dont la publication est confirmee
  const [dialog, setDialog] = useState(null); // { kind: 'restore' | 'delete', item }
  const [dialogError, setDialogError] = useState(null);
  const inputRef = useRef(null);

  const items = data ?? [];
  const published = items.find((c) => c.status === 'published');
  const defaultId = (items.find((c) => c.status === 'draft') ?? published)?.id ?? null;
  const currentId = items.some((c) => c.id === selectedId) ? selectedId : defaultId;
  const current = items.find((c) => c.id === currentId);
  const confirmPublish = currentId !== null && confirmedId === currentId;

  const say = (kind, text) => setNotice({ kind, text });
  const fail = (err, fallbackKey) => {
    if (handleApiError(err)) return;
    say('alert', t(err?.status === 0 ? 'upload.errorNetwork' : fallbackKey));
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || busy) return;
    if (!isPdf(file)) return say('alert', t('upload.errorType'));
    if (file.size === 0) return say('alert', t('upload.errorEmpty'));
    if (file.size > MAX_CV_BYTES) return say('alert', t('upload.errorSize'));
    setBusy(true);
    say('status', t('upload.busy'));
    try {
      const r = await adminApi.putRaw('/api/cv', file, 'application/pdf');
      setConfirmedId(null);
      if (r?.cv?.id) setSelectedId(r.cv.id);
      say('status', t(r?.duplicate ? 'upload.duplicate' : 'upload.done'));
      reload();
    } catch (err) {
      if (handleApiError(err)) return;
      // Le serveur est l'autorite : son message est affiche tel quel pour un refus (400/413/415), texte seul.
      if (err?.status === 0) say('alert', t('upload.errorNetwork'));
      else if ([400, 413, 415].includes(err?.status) && err.message && err.message !== err.code) say('alert', err.message);
      else say('alert', t('upload.errorGeneric'));
    } finally {
      setBusy(false);
    }
  };

  const publish = async (item, doneKey) => {
    setBusy(true);
    say('status', t('publish.busy'));
    try {
      await adminApi.post(`/api/cv/${encodeURIComponent(item.id)}/publish`);
      setConfirmedId(null);
      say('status', t(doneKey));
      reload();
      return true;
    } catch (err) {
      fail(err, 'publish.error');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const onPublishDraft = () => {
    if (!confirmPublish || !current || current.status !== 'draft' || busy) return; // garde en plus du bouton desactive
    publish(current, 'publish.done');
  };

  const download = async (item) => {
    try {
      saveBlob(await adminApi.download(fileUrl(item.id, true)), 'cv.pdf');
    } catch (err) {
      fail(err, 'download.error');
    }
  };

  const onConfirmDialog = async () => {
    if (!dialog) return;
    setBusy(true);
    setDialogError(null);
    try {
      if (dialog.kind === 'restore') {
        await adminApi.post(`/api/cv/${encodeURIComponent(dialog.item.id)}/publish`);
        say('status', t('restore.done'));
      } else {
        await adminApi.del(`/api/cv/${encodeURIComponent(dialog.item.id)}`);
        say('status', t('delete.done'));
      }
      setDialog(null);
      reload();
    } catch (err) {
      if (handleApiError(err)) return;
      setDialogError(t(err?.code === 'CV_PUBLISHED' ? 'delete.published' : dialog.kind === 'delete' ? 'delete.error' : 'action.error'));
    } finally {
      setBusy(false);
    }
  };

  const titleRef = useRef(null);
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, []);
  const closeDialog = useCallback(() => {
    setDialog(null);
    setDialogError(null);
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 ref={titleRef} tabIndex={-1} className="font-display text-3xl font-semibold outline-none">
          {t('title')}
        </h1>
        <p className="mt-2 text-muted">{t('intro')}</p>
        <p className="mt-1 text-sm text-muted">{t('a11y.note')}</p>
      </div>

      {notice ? (
        <p
          role={notice.kind === 'alert' ? 'alert' : 'status'}
          className={`rounded-md border px-3 py-2 ${notice.kind === 'alert' ? 'border-danger text-danger' : 'border-border'}`}
        >
          {notice.kind === 'alert' ? <span aria-hidden="true">! </span> : null}
          {notice.text}
        </p>
      ) : null}

      {status !== 'ready' ? (
        <LoadState status={status} networkError={networkError} onRetry={reload} />
      ) : (
        <>
          <GlassCard as="section" aria-labelledby="cv-current">
            <h2 id="cv-current" className="font-display text-xl font-semibold">
              {t('current.title')}
            </h2>
            {published ? (
              <>
                <p className="mt-2 text-muted">
                  {fill(t('current.meta'), { date: day(published.publishedAt), size: size(published.size), sha: shortSha(published.sha256) })}
                </p>
                <Button variant="secondary" className="mt-3" onClick={() => download(published)}>
                  {t('export.button')}
                </Button>
              </>
            ) : (
              <p className="mt-2 text-muted">{t('current.none')}</p>
            )}
          </GlassCard>

          <GlassCard as="section" aria-labelledby="cv-upload">
            <h2 id="cv-upload" className="font-display text-xl font-semibold">
              {t('upload.title')}
            </h2>
            <p className="mt-2 text-muted">{t('upload.hint')}</p>
            {/* Entree reellement focusable (clavier) ; l'etiquette sert de bouton visible. */}
            <input id="cv-file" ref={inputRef} type="file" accept="application/pdf,.pdf" disabled={busy} onChange={onFile} className="peer sr-only" />
            <label
              htmlFor="cv-file"
              className="mt-3 inline-flex min-h-touch cursor-pointer items-center justify-center rounded-md border border-transparent bg-button px-5 py-2 font-semibold text-white peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus peer-disabled:cursor-not-allowed peer-disabled:opacity-50"
            >
              {t('upload.choose')}
            </label>
          </GlassCard>

          {current ? (
            <GlassCard as="section" aria-labelledby="cv-preview">
              <h2 id="cv-preview" className="font-display text-xl font-semibold">
                {t('preview.title')}
              </h2>
              <p className="mt-1 text-sm text-muted">{fill(t('preview.for'), { date: day(current.uploadedAt) })}</p>
              <div className="mt-3">
                <Preview id={current.id} label={t('preview.title')} />
              </div>
              {current.status === 'draft' ? (
                <div className="mt-4 space-y-3">
                  <label className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={confirmPublish}
                      onChange={(e) => setConfirmedId(e.target.checked ? current.id : null)}
                      className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-accent)]"
                    />
                    <span>{t('publish.confirm')}</span>
                  </label>
                  <Button onClick={onPublishDraft} disabled={!confirmPublish || busy}>
                    {t('publish.button')}
                  </Button>
                </div>
              ) : null}
            </GlassCard>
          ) : null}

          <section aria-labelledby="cv-versions">
            <h2 id="cv-versions" className="font-display text-xl font-semibold">
              {t('versions.title')}
            </h2>
            {items.length === 0 ? (
              <p className="mt-3 text-muted">{t('versions.empty')}</p>
            ) : (
              <ul className="mt-3 space-y-2 p-0">
                {items.map((c) => (
                  <li key={c.id} className="list-none rounded-md border border-border bg-surface p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Tag tone={TONES[c.status] ?? 'neutral'}>{t(`versions.status.${TONES[c.status] ? c.status : 'archived'}`)}</Tag>
                      <span className="text-sm text-muted">
                        {fill(t('versions.row'), { date: day(c.uploadedAt), size: size(c.size), sha: shortSha(c.sha256) })}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button variant="secondary" aria-pressed={c.id === currentId} onClick={() => {
                          if (c.id !== currentId) setConfirmedId(null); // revenir sur une version redemande la confirmation
                          setSelectedId(c.id);
                        }}>
                        {t('versions.preview')}
                      </Button>
                      <Button variant="secondary" onClick={() => download(c)}>
                        {t('versions.download')}
                      </Button>
                      {c.status === 'archived' ? (
                        <Button variant="secondary" onClick={() => setDialog({ kind: 'restore', item: c })}>
                          {t('versions.restore')}
                        </Button>
                      ) : null}
                      {c.status !== 'published' ? (
                        <Button variant="secondary" className="border-danger text-danger" onClick={() => setDialog({ kind: 'delete', item: c })}>
                          {t('versions.delete')}
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {dialog ? (
        <ConfirmDialog
          title={t(`${dialog.kind}.title`)}
          body={t(`${dialog.kind}.body`)}
          confirmLabel={t(dialog.kind === 'restore' ? 'versions.restore' : 'versions.delete')}
          cancelLabel={tAdmin('common.cancel')}
          busy={busy}
          error={dialogError}
          onConfirm={onConfirmDialog}
          onCancel={closeDialog}
        />
      ) : null}
    </div>
  );
}
