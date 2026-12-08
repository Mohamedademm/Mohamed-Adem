import { useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Button from '../../../components/ui/Button.jsx';
import { adminApi } from '../../../api/admin.js';
import { useI18n } from '../../../i18n/I18nContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { emptyForm, fromProject, toPayload, validateProject } from '../../validation/project.js';
import ConfirmDialog from '../Messages/ConfirmDialog.jsx';
import ProjectPreview from './ProjectPreview.jsx';
import { useT } from '../../../i18n/useT.js';

const inputCls =
  'min-h-touch w-full rounded-md border border-border bg-bg px-3 py-2 text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus aria-[invalid=true]:border-danger';

/** Champ texte/zone/select avec label, aide et erreur associes (aria-describedby + aria-invalid). */
function Field({ id, label, error, hint, errorText, children }) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-err` : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="font-semibold">{label}</label>
      {hint ? <p id={`${id}-hint`} className="m-0 text-sm text-muted">{hint}</p> : null}
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? 'true' : undefined })}
      {error ? <p id={`${id}-err`} className="m-0 text-sm text-danger">{errorText}</p> : null}
    </div>
  );
}

const dotted = (k) => k.replace(/\./g, '-');

/** Cle d'erreur serveur -> cle de champ du formulaire ("_" = hors champ ; stack.0 -> stack ; demo -> demo.type). */
function serverKey(k) {
  if (k === '_') return 'form';
  const parts = k.split('.');
  if ((parts[0] === 'stack' || parts[0] === 'repos') && parts.length === 2) return parts[0];
  if (k === 'demo') return 'demo.type';
  return k;
}

/** Cree ou modifie un projet. Slug saisi a la creation, en lecture seule ensuite (immuable cote serveur). */
export default function ProjectForm({ api = adminApi, mode: modeProp }) {
  const { slug: slugParam } = useParams();
  const mode = modeProp ?? (slugParam ? 'edit' : 'create');
  const t = useT('admin');
  const { lang } = useI18n();
  const { handleApiError, saveDraft, peekDraft, clearDraft } = useAuth();
  const draftKey = mode === 'edit' ? `edit:${slugParam}` : 'create';
  const navigate = useNavigate();
  const uid = useId();
  const summaryRef = useRef(null);
  const [restored, setRestored] = useState(() => mode === 'create' && peekDraft('create') !== null);
  const [values, setValues] = useState(() => (mode === 'create' ? peekDraft('create') ?? emptyForm() : emptyForm()));
  const [loadState, setLoadState] = useState(mode === 'edit' ? 'loading' : 'ready');
  const [errors, setErrors] = useState({});
  const [serverMsg, setServerMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [focusTick, setFocusTick] = useState(0);
  const bump = () => setFocusTick((n) => n + 1);
  const [confirmDel, setConfirmDel] = useState(false);
  const [deleteErr, setDeleteErr] = useState(false);

  useEffect(() => {
    if (mode !== 'edit') return undefined;
    const ctrl = new AbortController();
    api
      .get(`/api/projects/admin/${encodeURIComponent(slugParam)}`, { signal: ctrl.signal })
      .then((r) => {
        if (ctrl.signal.aborted) return;
        const d = peekDraft(draftKey);
        setValues(d ?? fromProject(r.project));
        if (d) {
          setRestored(true);
          clearDraft();
        }
        setLoadState('ready');
      })
      .catch((err) => {
        if (ctrl.signal.aborted || handleApiError(err)) return;
        setLoadState(err?.status === 404 ? 'notfound' : 'error');
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, slugParam]);

  // Un brouillon restaure en creation est consomme une fois affiche (memoire seulement).
  useEffect(() => {
    if (mode === 'create') clearDraft();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const errorKeys = Object.keys(errors);
  // Le focus va sur le resume apres chaque echec (validation locale OU refus du serveur, resultat asynchrone).
  useEffect(() => {
    if (focusTick > 0 && (errorKeys.length > 0 || serverMsg)) summaryRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusTick]);

  const set = (patch) => setValues((v) => ({ ...v, ...patch }));
  const setPair = (key, lng, text) => setValues((v) => ({ ...v, [key]: { ...v[key], [lng]: text } }));
  const setMedia = (i, patch) => setValues((v) => ({ ...v, media: v.media.map((m, j) => (j === i ? { ...m, ...patch } : m)) }));

  const errText = (k) => {
    const code = errors[k];
    if (!code) return '';
    return t(`projects.e.${code}`) ?? code;
  };
  const fid = (k) => `${uid}-${dotted(k)}`;

  const onSubmit = async (e) => {
    e.preventDefault();
    const payload = toPayload(values, { mode });
    const { ok, errors: found } = validateProject(payload, { mode });
    setServerMsg('');
    setRestored(false);
    if (!ok) {
      setErrors(found);
      bump();
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      if (mode === 'create') await api.post('/api/projects', payload);
      else await api.put(`/api/projects/${encodeURIComponent(slugParam)}`, payload);
      clearDraft();
      navigate('/admin/projects', { replace: true });
    } catch (err) {
      // Session expiree : le contenu saisi est garde en memoire (jamais en stockage) pour le retour apres reconnexion.
      if (err?.status === 401) saveDraft(draftKey, values);
      if (handleApiError(err)) return;
      if (err?.status === 400 && err.fields) {
        // Contrat serveur : error.details (chemin pointe -> message) normalise en err.fields ; meme cle que la validation miroir.
        setErrors(Object.fromEntries(Object.keys(err.fields).map((k) => [serverKey(k), 'server'])));
      } else if (err?.status === 409) {
        setErrors({ slug: 'duplicate' });
      } else {
        setServerMsg(t('projects.serverError'));
      }
      bump();
    } finally {
      setSaving(false);
    }
  };

  const doDelete = async () => {
    setDeleteErr(false);
    setSaving(true);
    try {
      await api.del(`/api/projects/${encodeURIComponent(slugParam)}`);
      navigate('/admin/projects', { replace: true });
    } catch (err) {
      if (!handleApiError(err)) setDeleteErr(true);
    } finally {
      setSaving(false);
    }
  };

  if (loadState === 'loading') return <p role="status" aria-busy="true" className="text-muted">{t('projects.loading')}</p>;
  if (loadState === 'notfound' || loadState === 'error') {
    return (
      <div>
        <p role="alert" className="text-danger">{loadState === 'notfound' ? t('projects.notFound') : t('projects.loadError')}</p>
        <Link to="/admin/projects" className="underline">{t('projects.back')}</Link>
      </div>
    );
  }

  const errText2 = (k) => (errors[k] === 'duplicate' ? t('projects.duplicate') : errText(k));
  const labelFor = (k) => {
    if (k === 'form') return t('projects.serverError');
    const [base, idx, sub] = k.split('.');
    if (base === 'media') return `${t('projects.media')} ${Number(idx) + 1} (${sub === 'url' ? t('projects.mediaUrl') : t('projects.mediaAlt')})`;
    if (k === 'demo.type') return t('projects.demoType');
    if (k === 'demo.url') return t('projects.demoUrl');
    const names = { slug: t('projects.slug'), title: t('projects.fTitle'), summary: t('projects.fSummary'), problem: t('projects.fProblem'), solution: t('projects.fSolution'), result: t('projects.fResult'), role: t('projects.fRole'), stack: t('projects.fStack'), repos: t('projects.fRepos'), order: t('projects.order') };
    const lng = idx && (idx === 'fr' || idx === 'en') ? ` (${t(`projects.${idx}`)})` : '';
    return `${names[base] ?? k}${lng}`;
  };
  const targetId = (k) => {
    if (k === 'demo.type') return fid('demoType');
    if (k === 'demo.url') return fid('demoUrl');
    return fid(k);
  };

  const bilingualFields = (key, label, rows) =>
    ['fr', 'en'].map((lng) => {
      const k = `${key}.${lng}`;
      return (
        <Field key={k} id={fid(k)} label={`${label} (${t(`projects.${lng}`)})`} error={errors[k]} errorText={errText2(k)}>
          {(a) =>
            rows ? (
              <textarea {...a} rows={rows} lang={lng} className={inputCls} value={values[key][lng]} onChange={(e) => setPair(key, lng, e.target.value)} />
            ) : (
              <input {...a} type="text" lang={lng} className={inputCls} value={values[key][lng]} onChange={(e) => setPair(key, lng, e.target.value)} />
            )
          }
        </Field>
      );
    });

  const previewProject = {
    title: values.title,
    summary: values.summary,
    stack: values.stack.split(',').map((x) => x.trim()).filter(Boolean),
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 font-display text-3xl font-bold">{mode === 'edit' ? t('projects.editTitle') : t('projects.newTitle')}</h1>
        <Link to="/admin/projects" className="inline-flex min-h-touch items-center underline">{t('projects.back')}</Link>
      </div>

      {restored ? <p role="status" className="mb-4 rounded-md border border-border bg-surface p-3">{t('projects.draftRestored')}</p> : null}

      <div ref={summaryRef} tabIndex={-1} role="alert" aria-live="assertive" className="mb-4 outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus">
        {errorKeys.length > 0 || serverMsg ? (
          <div className="rounded-md border border-danger p-4">
            <p className="m-0 font-semibold text-danger">{serverMsg || t('projects.errorSummary')}</p>
            {errorKeys.length > 0 ? (
              <ul className="mb-0 mt-2">
                {errorKeys.map((k) => (
                  <li key={k}>
                    {k === 'form' ? <span className="inline-flex min-h-touch items-center">{errText2(k)}</span> : <a href={`#${targetId(k)}`} className="inline-flex min-h-touch items-center underline" onClick={(e) => { e.preventDefault(); document.getElementById(targetId(k))?.focus(); }}>
                      {labelFor(k)} : {errText2(k)}
                    </a>}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <form onSubmit={onSubmit} noValidate className="flex min-w-0 flex-col gap-6">
          <fieldset className="m-0 flex min-w-0 flex-col gap-4 rounded-lg border border-border p-4">
            <legend className="px-2 font-display text-lg font-bold">{t('projects.identity')}</legend>
            <Field id={fid('slug')} label={t('projects.slug')} hint={mode === 'create' ? t('projects.slugHint') : undefined} error={errors.slug} errorText={errText2('slug')}>
              {(a) => (
                <input {...a} type="text" className={inputCls} value={values.slug} readOnly={mode === 'edit'} autoCapitalize="none" spellCheck={false} onChange={(e) => set({ slug: e.target.value })} />
              )}
            </Field>
            {bilingualFields('title', t('projects.fTitle'))}
            {bilingualFields('summary', t('projects.fSummary'), 3)}
            <Field id={fid('role')} label={t('projects.fRole')} error={errors.role} errorText={errText2('role')}>
              {(a) => <input {...a} type="text" className={inputCls} value={values.role} onChange={(e) => set({ role: e.target.value })} />}
            </Field>
          </fieldset>

          <fieldset className="m-0 flex min-w-0 flex-col gap-4 rounded-lg border border-border p-4">
            <legend className="px-2 font-display text-lg font-bold">{t('projects.content')}</legend>
            {bilingualFields('problem', t('projects.fProblem'), 4)}
            {bilingualFields('solution', t('projects.fSolution'), 4)}
            {bilingualFields('result', t('projects.fResult'), 4)}
            <Field id={fid('stack')} label={t('projects.fStack')} error={errors.stack} errorText={errText2('stack')}>
              {(a) => <input {...a} type="text" className={inputCls} value={values.stack} onChange={(e) => set({ stack: e.target.value })} />}
            </Field>
          </fieldset>

          <fieldset className="m-0 flex min-w-0 flex-col gap-4 rounded-lg border border-border p-4">
            <legend className="px-2 font-display text-lg font-bold">{t('projects.links')}</legend>
            <Field id={fid('repos')} label={t('projects.fRepos')} error={errors.repos} errorText={errText2('repos')}>
              {(a) => <textarea {...a} rows={3} className={inputCls} spellCheck={false} value={values.repos} onChange={(e) => set({ repos: e.target.value })} />}
            </Field>
            <Field id={fid('demoType')} label={t('projects.demoType')} error={errors['demo.type']} errorText={errText2('demo.type')}>
              {(a) => (
                <select {...a} className={inputCls} value={values.demoType} onChange={(e) => set({ demoType: e.target.value })}>
                  <option value="none">{t('projects.demoNone')}</option>
                  <option value="live">{t('projects.demoLive')}</option>
                  <option value="video">{t('projects.demoVideo')}</option>
                </select>
              )}
            </Field>
            {values.demoType !== 'none' ? (
              <Field id={fid('demoUrl')} label={t('projects.demoUrl')} error={errors['demo.url']} errorText={errText2('demo.url')}>
                {(a) => <input {...a} type="url" inputMode="url" className={inputCls} spellCheck={false} value={values.demoUrl} onChange={(e) => set({ demoUrl: e.target.value })} />}
              </Field>
            ) : null}

            <div className="flex flex-col gap-3">
              <h3 className="m-0 font-semibold">{t('projects.media')}</h3>
              {errors.media ? <p className="m-0 text-sm text-danger">{errText2('media')}</p> : null}
              {values.media.map((m, i) => (
                <div key={i} className="flex flex-col gap-3 rounded-md border border-border p-3">
                  <Field id={fid(`media.${i}.url`)} label={`${t('projects.mediaUrl')} ${i + 1}`} error={errors[`media.${i}.url`]} errorText={errText2(`media.${i}.url`)}>
                    {(a) => <input {...a} type="url" inputMode="url" className={inputCls} spellCheck={false} value={m.url} onChange={(e) => setMedia(i, { url: e.target.value })} />}
                  </Field>
                  <Field id={fid(`media.${i}.alt.fr`)} label={`${t('projects.mediaAlt')} ${i + 1} (${t('projects.fr')})`} error={errors[`media.${i}.alt.fr`]} errorText={errText2(`media.${i}.alt.fr`)}>
                    {(a) => <input {...a} type="text" lang="fr" className={inputCls} value={m.altFr} onChange={(e) => setMedia(i, { altFr: e.target.value })} />}
                  </Field>
                  <Field id={fid(`media.${i}.alt.en`)} label={`${t('projects.mediaAlt')} ${i + 1} (${t('projects.en')})`} error={errors[`media.${i}.alt.en`]} errorText={errText2(`media.${i}.alt.en`)}>
                    {(a) => <input {...a} type="text" lang="en" className={inputCls} value={m.altEn} onChange={(e) => setMedia(i, { altEn: e.target.value })} />}
                  </Field>
                  <div>
                    <Button variant="secondary" onClick={() => set({ media: values.media.filter((_, j) => j !== i) })}>
                      {`${t('projects.removeMedia')} ${i + 1}`}
                    </Button>
                  </div>
                </div>
              ))}
              <div>
                <Button variant="secondary" onClick={() => set({ media: [...values.media, { url: '', altFr: '', altEn: '' }] })}>
                  {t('projects.addMedia')}
                </Button>
              </div>
            </div>
          </fieldset>

          <fieldset className="m-0 flex min-w-0 flex-col gap-4 rounded-lg border border-border p-4">
            <legend className="px-2 font-display text-lg font-bold">{t('projects.publication')}</legend>
            <Field id={fid('order')} label={t('projects.order')} error={errors.order} errorText={errText2('order')}>
              {(a) => <input {...a} type="text" inputMode="numeric" className={`${inputCls} max-w-40`} value={values.order} onChange={(e) => set({ order: e.target.value })} />}
            </Field>
            {[['published', t('projects.publishedLabel')], ['featured', t('projects.featuredLabel')], ['toConfirm', t('projects.toConfirmLabel')]].map(([k, label]) => (
              <label key={k} className="flex min-h-touch cursor-pointer items-center gap-3">
                <input type="checkbox" className="h-5 w-5 accent-[var(--color-accent)]" checked={values[k]} onChange={(e) => set({ [k]: e.target.checked })} />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>

          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={saving}>{saving ? t('projects.saving') : t('projects.save')}</Button>
            <Link to="/admin/projects" className="inline-flex min-h-touch min-w-touch items-center justify-center rounded-md border border-border bg-surface px-5 py-2 font-semibold hover:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
              {t('projects.cancel')}
            </Link>
            {mode === 'edit' ? (
              <Button variant="secondary" disabled={saving} onClick={() => setConfirmDel(true)}>{t('projects.delete')}</Button>
            ) : null}
          </div>
        </form>

        <aside className="min-w-0 lg:sticky lg:top-4 lg:self-start">
          <ProjectPreview project={previewProject} lang={lang} />
        </aside>
      </div>

      {confirmDel ? (
        <ConfirmDialog title={t('projects.deleteTitle')} body={t('projects.deleteBody')} confirmLabel={t('projects.confirm')} cancelLabel={t('projects.cancel')} busy={saving} error={deleteErr ? t('common.deleteError') : null} onConfirm={doDelete} onCancel={() => { setDeleteErr(false); setConfirmDel(false); }} />
      ) : null}
    </div>
  );
}
