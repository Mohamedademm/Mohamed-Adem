import { useEffect, useRef, useState } from 'react';
import Button from '../../../components/ui/Button.jsx';
import GlassCard from '../../../components/ui/GlassCard.jsx';
import { useT } from '../../../i18n/useT.js';
import { adminApi } from '../../../api/admin.js';
import { useI18n } from '../../../i18n/I18nContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { fill, saveBlob } from '../Cv/files.js';

const MAX_IMPORT_BYTES = 1024 * 1024;

// Libelles locaux (le perimetre de cette page exclut les fichiers de langue) : les messages serveur sont en anglais.
const LOCAL = {
  fr: {
    cancel: "Annuler l'import",
    cancelled: 'Import annulé : rien n’a été modifié.',
    confirm: 'Je comprends que cela remplace le contenu actuel.',
    codes: {
      VALIDATION_ERROR: 'Le contenu du fichier est invalide pour un import.',
      PAYLOAD_TOO_LARGE: 'Ce fichier est trop volumineux (1 Mo maximum).',
    },
  },
  en: {
    cancel: 'Cancel the import',
    cancelled: 'Import cancelled: nothing was changed.',
    confirm: 'I understand this replaces the current content.',
    codes: {
      VALIDATION_ERROR: 'The file content is not valid for an import.',
      PAYLOAD_TOO_LARGE: 'This file is too large (1 MB maximum).',
    },
  },
};

const readText = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsText(file);
  });

function NameList({ title, names }) {
  if (!names?.length) return null;
  return (
    <div className="mt-3">
      <h3 className="font-semibold">{title}</h3>
      <ul className="mt-1 list-disc space-y-1 pl-6">
        {names.map((n) => (
          <li key={String(n)} className="break-words">
            {String(n)}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Backup() {
  const t = useT('adminBackup');
  const { lang } = useI18n();
  const local = LOCAL[lang] ?? LOCAL.en;
  const { handleApiError } = useAuth();
  const [confirmed, setConfirmed] = useState(false);
  const [withMessages, setWithMessages] = useState(false);
  const [notice, setNotice] = useState(null); // { kind: 'status' | 'alert', text }
  const [busy, setBusy] = useState(false);
  // Import en deux temps : le contenu valide et le jeton du dry-run restent en memoire (jamais stockes).
  const [pending, setPending] = useState(null); // { payload, diff, ignored, token }
  const titleRef = useRef(null);
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, []);

  const say = (kind, text) => setNotice({ kind, text });
  const serverMessage = (err, fallbackKey) => {
    if (err?.status === 0) return t('import.errorNetwork');
    if (err?.status === 409 || err?.code === 'VERSION_CONFLICT') return t('import.errorConflict');
    if (err?.status === 403 && err?.code === 'CONFIRMATION_INVALID') return t('import.errorToken');
    const known = LOCAL[lang]?.codes[err?.code];
    if (known) return known;
    return t(fallbackKey);
  };
  const onCancel = () => {
    if (busy) return;
    setPending(null);
    setConfirmed(false);
    say('status', local.cancelled);
  };

  const onExport = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const blob = await adminApi.download(`/api/admin/export${withMessages ? '?messages=1' : ''}`);
      saveBlob(blob, `portfolio-export-${new Date().toISOString().slice(0, 10)}.json`);
    } catch (err) {
      if (!handleApiError(err)) say('alert', t('export.error'));
    } finally {
      setBusy(false);
    }
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || busy) return;
    setPending(null);
    setConfirmed(false);
    setNotice(null);
    if (file.size > MAX_IMPORT_BYTES) return say('alert', t('import.errorSize'));
    let payload;
    try {
      payload = JSON.parse(await readText(file));
    } catch {
      return say('alert', t('import.errorJson'));
    }
    setBusy(true);
    say('status', t('import.checking'));
    try {
      const r = await adminApi.post('/api/admin/import?dryRun=1', payload);
      const diff = r?.diff ?? { site: [], projects: {} };
      setPending({ payload, diff, ignored: Number(r?.ignoredMessages) || 0, token: typeof r?.token === 'string' ? r.token : '' });
      setNotice(null);
    } catch (err) {
      if (!handleApiError(err)) say('alert', serverMessage(err, 'import.errorGeneric'));
    } finally {
      setBusy(false);
    }
  };

  const onApply = async () => {
    if (!pending || busy || !confirmed) return;
    setBusy(true);
    say('status', t('import.applying'));
    try {
      await adminApi.post('/api/admin/import?dryRun=0', pending.payload, { headers: { 'x-import-token': pending.token } });
      setPending(null);
      say('status', t('import.done'));
    } catch (err) {
      if (!handleApiError(err)) {
        setPending(null);
        say('alert', serverMessage(err, 'import.errorGeneric'));
      }
    } finally {
      setBusy(false);
    }
  };

  const d = pending?.diff;
  const proj = d?.projects ?? {};
  const empty = d && !d.site?.length && !proj.added?.length && !proj.changed?.length && !proj.removed?.length;

  return (
    <div className="space-y-8">
      <div>
        <h1 ref={titleRef} tabIndex={-1} className="font-display text-3xl font-semibold outline-none">
          {t('title')}
        </h1>
        <p className="mt-2 text-muted">{t('intro')}</p>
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

      <GlassCard as="section" aria-labelledby="bk-export">
        <h2 id="bk-export" className="font-display text-xl font-semibold">
          {t('export.title')}
        </h2>
        <p className="mt-2 text-muted">{t('export.body')}</p>
        <label className="mt-3 flex items-start gap-3">
          <input
            type="checkbox"
            checked={withMessages}
            onChange={(e) => setWithMessages(e.target.checked)}
            className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-accent)]"
          />
          <span>{t('export.messages')}</span>
        </label>
        {withMessages ? <p className="mt-1 text-sm text-warning">{t('export.messagesWarn')}</p> : null}
        <Button className="mt-4" onClick={onExport} disabled={busy}>
          {t('export.button')}
        </Button>
      </GlassCard>

      <GlassCard as="section" aria-labelledby="bk-import">
        <h2 id="bk-import" className="font-display text-xl font-semibold">
          {t('import.title')}
        </h2>
        <p className="mt-2 text-muted">{t('import.body')}</p>
        <input id="bk-file" type="file" accept="application/json,.json" disabled={busy} onChange={onFile} className="peer sr-only" />
        <label
          htmlFor="bk-file"
          className="mt-3 inline-flex min-h-touch cursor-pointer items-center justify-center rounded-md border border-border bg-surface px-5 py-2 font-semibold peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus peer-disabled:cursor-not-allowed peer-disabled:opacity-50"
        >
          {t('import.choose')}
        </label>

        {pending ? (
          <div className="mt-6" aria-labelledby="bk-diff" role="group">
            <h3 id="bk-diff" className="font-display text-lg font-semibold">
              {t('diff.title')}
            </h3>
            {empty ? (
              <p className="mt-2">{t('diff.none')}</p>
            ) : (
              <>
                <NameList title={t('diff.site')} names={d.site} />
                <NameList title={t('diff.added')} names={proj.added} />
                <NameList title={t('diff.changed')} names={proj.changed} />
                <NameList title={t('diff.removed')} names={proj.removed} />
              </>
            )}
            {pending.ignored > 0 ? <p className="mt-3 text-sm text-muted">{fill(t('diff.messages'), { count: pending.ignored })}</p> : null}
            {!empty ? (
              <label className="mt-4 flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-accent)]"
                />
                <span>{local.confirm}</span>
              </label>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-3">
              {!empty ? (
                <Button onClick={onApply} disabled={busy || !pending.token || !confirmed}>
                  {t('import.apply')}
                </Button>
              ) : null}
              <Button variant="secondary" onClick={onCancel} disabled={busy}>
                {local.cancel}
              </Button>
            </div>
          </div>
        ) : null}
      </GlassCard>
    </div>
  );
}
