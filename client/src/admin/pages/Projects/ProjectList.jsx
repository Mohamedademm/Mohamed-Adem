import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, CircleDashed, Star } from 'lucide-react';
import Button from '../../../components/ui/Button.jsx';
import Tag from '../../../components/ui/Tag.jsx';
import { adminApi } from '../../../api/admin.js';
import { useI18n } from '../../../i18n/I18nContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import ConfirmDialog from '../Messages/ConfirmDialog.jsx';
import { LoadState } from '../Messages/shared.jsx';
import { useT } from '../../../i18n/useT.js';

const linkCls =
  'inline-flex min-h-touch min-w-touch items-center justify-center rounded-md border border-border bg-surface px-4 py-2 font-semibold text-text hover:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

export default function ProjectList({ api = adminApi }) {
  const t = useT('admin');
  const { lang } = useI18n();
  const { handleApiError } = useAuth();
  const [load, setLoad] = useState({ status: 'loading', data: null, networkError: false });
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  useEffect(() => {
    const ctrl = new AbortController();
    api
      .get('/api/projects/admin', { signal: ctrl.signal })
      .then((data) => !ctrl.signal.aborted && setLoad({ status: 'ready', data }))
      .catch((err) => {
        if (ctrl.signal.aborted || handleApiError(err)) return;
        setLoad({ status: 'error', data: null, networkError: err?.status === 0 });
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick]);
  const { status, data, networkError } = load;
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [problem, setProblem] = useState('');

  const items = [...(data?.items ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.slug.localeCompare(b.slug));

  const [deleteProblem, setDeleteProblem] = useState('');
  const run = async (action, okMessage, onFail = () => setProblem(t('projects.serverError'))) => {
    setBusy(true);
    setProblem('');
    setNotice('');
    try {
      await action();
      setNotice(okMessage);
      reload();
      return true;
    } catch (err) {
      if (!handleApiError(err)) onFail();
      return false;
    } finally {
      setBusy(false);
    }
  };

  const toggle = (p, field) => run(() => api.put(`/api/projects/${encodeURIComponent(p.slug)}`, { [field]: !p[field] }), t('projects.statusChanged'));
  const confirmDelete = async () => {
    const slug = toDelete.slug;
    setDeleteProblem('');
    const ok = await run(() => api.del(`/api/projects/${encodeURIComponent(slug)}`), t('projects.statusChanged'), () => setDeleteProblem(t('common.deleteError')));
    if (ok) setToDelete(null);
  };

  return (
    <section aria-labelledby="projects-title">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 id="projects-title" className="m-0 font-display text-3xl font-bold">{t('projects.title')}</h1>
        <Link to="/admin/projects/new" className={`${linkCls} border-accent bg-accent text-accent-contrast`}>{t('projects.new')}</Link>
      </div>

      <div role="status" aria-live="polite" className="mb-3 min-h-6 text-sm text-muted">{notice}</div>
      {problem ? <p role="alert" className="mb-3 text-danger">{problem}</p> : null}

      {status === 'loading' || status === 'error' ? (
        <LoadState status={status} networkError={networkError} onRetry={() => { setLoad({ status: 'loading', data: null, networkError: false }); reload(); }} />
      ) : null}
      {status === 'ready' && items.length === 0 ? <p className="text-muted">{t('projects.empty')}</p> : null}

      {status === 'ready' && items.length > 0 ? (
        <ul aria-label={t('projects.list')} className="m-0 flex list-none flex-col gap-3 p-0">
          {items.map((p) => (
            <li key={p.slug} className="min-w-0 rounded-lg border border-border bg-surface p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="m-0 min-w-0 break-words font-display text-lg font-bold">{p.title?.[lang]}</h2>
                {p.published === false ? (
                  <Tag tone="warning" icon={<CircleDashed size={14} />}>{t('projects.draft')}</Tag>
                ) : (
                  <Tag tone="success" icon={<CheckCircle2 size={14} />}>{t('projects.published')}</Tag>
                )}
                {p.featured ? <Tag tone="accent" icon={<Star size={14} />}>{t('projects.featured')}</Tag> : null}
                <Tag>{`${t('projects.order')} ${p.order ?? 0}`}</Tag>
              </div>
              <p className="mb-3 mt-1 break-all text-sm text-muted">{p.slug}</p>
              <div className="flex flex-wrap gap-2">
                <Link to={`/admin/projects/edit/${encodeURIComponent(p.slug)}`} className={linkCls} aria-label={`${t('projects.edit')} : ${p.title?.[lang]}`}>
                  {t('projects.edit')}
                </Link>
                <Button variant="secondary" disabled={busy} onClick={() => toggle(p, 'published')} aria-label={`${p.published === false ? t('projects.publish') : t('projects.unpublish')} : ${p.title?.[lang]}`}>
                  {p.published === false ? t('projects.publish') : t('projects.unpublish')}
                </Button>
                <Button variant="secondary" disabled={busy} onClick={() => toggle(p, 'featured')} aria-label={`${p.featured ? t('projects.unfeature') : t('projects.feature')} : ${p.title?.[lang]}`}>
                  {p.featured ? t('projects.unfeature') : t('projects.feature')}
                </Button>
                <Button variant="secondary" disabled={busy} onClick={() => setToDelete(p)} aria-label={`${t('projects.delete')} : ${p.title?.[lang]}`}>
                  {t('projects.delete')}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {toDelete ? (
        <ConfirmDialog
          title={t('projects.deleteTitle')}
          body={`${toDelete.title?.[lang] ?? toDelete.slug} - ${t('projects.deleteBody')}`}
          confirmLabel={t('projects.confirm')}
          cancelLabel={t('projects.cancel')}
          busy={busy}
          error={deleteProblem || null}
          onConfirm={confirmDelete}
          onCancel={() => {
            setDeleteProblem('');
            setToDelete(null);
          }}
        />
      ) : null}
    </section>
  );
}
