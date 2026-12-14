import { useEffect, useRef, useState } from 'react';
import Button from '../../../components/ui/Button.jsx';
import { adminApi } from '../../../api/admin.js';
import { useI18n } from '../../../i18n/I18nContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { fromSite, newItem, SECTIONS, strip, toPayload, validateSection } from '../../validation/site.js';
import ConfirmDialog from '../Messages/ConfirmDialog.jsx';
import { FieldInput } from './fields.jsx';

/** Texte de l'apercu : valeur dans la langue courante ; une coordonnee non publiee n'apparait pas. */
function previewLines(name, draft, lang) {
  const s = SECTIONS[name];
  const one = (f, v) => {
    if (f.type === 'loc') return v[lang] || v.fr || v.en;
    if (f.type === 'locList') return v.map((x) => x[lang] || x.fr || x.en).filter(Boolean).join(' / ');
    if (f.type === 'contact') return v.visible ? v.value : '';
    if (f.type === 'select' || f.type === 'key') return '';
    return v;
  };
  const items = s.kind === 'object' ? [draft] : draft;
  return items.map((it) => s.fields.map((f) => one(f, it[f.name])).filter((x) => typeof x === 'string' && x.trim() !== '').join(' - ')).filter(Boolean);
}

/**
 * Editeur d'UNE section : brouillon local, validation de confort, un seul bouton Enregistrer.
 * Envoie { version, [nom]: valeur } ; les erreurs du serveur (chemins "nom.0.champ") sont rattachees aux champs.
 */
export default function SectionEditor({ name, title, site, version, t, onSaved, onDirty, onConflict }) {
  const s = SECTIONS[name];
  const { lang } = useI18n();
  const { handleApiError } = useAuth();
  const initial = useRef(fromSite(name, site[name]));
  const [draft, setDraft] = useState(initial.current);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle'); // idle | saving | saved | failed
  const [message, setMessage] = useState('');
  const [removing, setRemoving] = useState(null);

  const dirty = JSON.stringify(strip(draft)) !== JSON.stringify(strip(initial.current));
  useEffect(() => {
    onDirty(name, dirty);
    return () => onDirty(name, false);
  }, [dirty, name, onDirty]);

  const change = (next) => {
    setDraft(next);
    if (status === 'saved') setStatus('idle');
  };
  const setField = (path, value) => change(s.kind === 'object' ? { ...draft, [path]: value } : draft);
  const setItemField = (i, fname, value) => change(draft.map((it, j) => (j === i ? { ...it, [fname]: value } : it)));
  const move = (i, d) => {
    const next = [...draft];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    change(next);
  };

  const save = async (e) => {
    e.preventDefault();
    const local = validateSection(name, draft);
    if (Object.keys(local).length > 0) {
      setErrors(Object.fromEntries(Object.entries(local).map(([k, c]) => [k, t(`err.${c}`)])));
      setStatus('failed');
      setMessage(t('error.fix'));
      return;
    }
    setErrors({});
    setStatus('saving');
    try {
      const res = await adminApi.put('/api/site/admin', { version, [name]: toPayload(name, draft) });
      initial.current = fromSite(name, res.site[name]);
      setDraft(initial.current);
      setStatus('saved');
      setMessage(t('saved'));
      onSaved(res.site);
    } catch (err) {
      if (handleApiError(err)) return;
      setStatus('failed');
      if (err.status === 409) {
        setMessage(t('conflict.message'));
        onConflict();
      } else if (err.status === 400 && err.fields) {
        const prefix = `${name}.`;
        setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, v]) => [k.startsWith(prefix) ? k.slice(prefix.length) : k, v[0]])));
        setMessage(t('error.server'));
      } else setMessage(t(err.status === 0 ? 'error.network' : 'error.generic'));
    }
  };

  const lines = previewLines(name, draft, lang);
  const sid = `c-${name}`;
  return (
    <form onSubmit={save} noValidate aria-label={title} className="flex flex-col gap-5">
      {s.kind === 'object' ? (
        s.fields.map((f) => <FieldInput key={f.name} sid={sid} f={f} path={f.name} value={draft[f.name]} onChange={(v) => setField(f.name, v)} errors={errors} t={t} />)
      ) : (
        <>
          <ul className="m-0 flex list-none flex-col gap-4 p-0">
            {draft.map((it, i) => {
              const label = (s.titleField && it[s.titleField]) || `${t('item')} ${i + 1}`;
              return (
                <li key={it._k} className="flex flex-col gap-4 rounded-md border border-border p-4">
                  <p className="m-0 font-semibold">{label}</p>
                  {s.fields.map((f) => (
                    <FieldInput key={f.name} sid={`${sid}-${i}`} f={f} path={`${i}.${f.name}`} value={it[f.name]} onChange={(v) => setItemField(i, f.name, v)} errors={errors} t={t} />
                  ))}
                  <div className="flex flex-wrap gap-2">
                    {s.ordered ? (
                      <>
                        <Button variant="secondary" aria-disabled={i === 0 || undefined} aria-label={`${t('moveUp')} : ${label}`} onClick={() => i > 0 && move(i, -1)}>
                          {t('moveUp')}
                        </Button>
                        <Button variant="secondary" aria-disabled={i === draft.length - 1 || undefined} aria-label={`${t('moveDown')} : ${label}`} onClick={() => i < draft.length - 1 && move(i, 1)}>
                          {t('moveDown')}
                        </Button>
                      </>
                    ) : null}
                    <Button variant="secondary" aria-label={`${t('remove')} : ${label}`} onClick={() => setRemoving(i)}>
                      {t('remove')}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
          <div>
            <Button variant="secondary" disabled={draft.length >= s.maxItems} onClick={() => change([...draft, newItem(name)])}>
              {t('add')} : {title}
            </Button>
          </div>
        </>
      )}

      {name === 'contact' ? <p className="m-0 rounded-md border border-border p-3 text-sm">{t('publish.warning')}</p> : null}

      {lines.length > 0 ? (
        <section aria-label={`${t('preview')} : ${title}`} className="rounded-md border border-dashed border-border p-3">
          <h4 className="m-0 text-sm font-semibold text-muted">{t('preview')}</h4>
          {lines.map((l, i) => (
            <p key={i} className="m-0 mt-1 break-words">
              {l}
            </p>
          ))}
        </section>
      ) : null}

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={status === 'saving' || !dirty}>
          {status === 'saving' ? t('saving') : t('save')}
        </Button>
        {dirty ? (
          <span className="text-sm">
            <span aria-hidden="true">* </span>
            {t('dirty')}
          </span>
        ) : null}
        <p role={status === 'failed' ? 'alert' : 'status'} className={`m-0 text-sm ${status === 'failed' ? 'text-danger' : ''}`}>
          {status === 'failed' ? <span aria-hidden="true">! </span> : status === 'saved' ? <span aria-hidden="true">OK </span> : null}
          {status === 'idle' || status === 'saving' ? '' : message}
        </p>
      </div>

      {removing !== null ? (
        <ConfirmDialog
          title={t('confirm.title')}
          body={t('confirm.body')}
          confirmLabel={t('confirm.delete')}
          cancelLabel={t('confirm.cancel')}
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            change(draft.filter((_, j) => j !== removing));
            setRemoving(null);
          }}
        />
      ) : null}
    </form>
  );
}
