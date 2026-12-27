import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../../../components/ui/Button.jsx';
import { adminApi } from '../../../api/admin.js';
import { useT } from '../../../i18n/useT.js';
import ConfirmDialog from '../Messages/ConfirmDialog.jsx';
import { LoadState } from '../Messages/shared.jsx';
import { useAdminData } from '../Messages/useAdminData.js';
import SectionEditor from './SectionEditor.jsx';

const GROUPS = [
  { id: 'profile', names: ['profile'] },
  { id: 'home', names: ['home'] },
  { id: 'about', names: ['about'] },
  { id: 'skills', names: ['skills'] },
  { id: 'journey', names: ['education', 'experience', 'languages'] },
  { id: 'links', names: ['social', 'contact'] },
  { id: 'footer', names: ['footer'] },
];

function Group({ group, open, onToggle, dirtyCount, children }) {
  const t = useT('adminContent');
  const hid = `grp-${group.id}`;
  return (
    <section className="rounded-lg border border-border bg-bg-elevated">
      <h2 className="m-0 font-display text-xl font-semibold">
        <button
          type="button"
          id={`${hid}-btn`}
          aria-expanded={open}
          aria-controls={`${hid}-panel`}
          onClick={onToggle}
          className="flex min-h-touch w-full items-center justify-between gap-3 rounded-lg px-4 py-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <span>
            {t(`group.${group.id}`)}
            {dirtyCount > 0 ? <span className="ml-3 text-sm font-normal">* {t('dirty')}</span> : null}
          </span>
          <span aria-hidden="true">{open ? '−' : '+'}</span>
        </button>
      </h2>
      {/* Reste monte (hidden) : un brouillon n'est jamais perdu en repliant. */}
      <div id={`${hid}-panel`} role="region" aria-labelledby={`${hid}-btn`} hidden={!open} className="flex flex-col gap-8 px-4 pb-5">
        {children}
      </div>
    </section>
  );
}

function Editor({ site: initialSite, onReload }) {
  const t = useT('adminContent');
  const [site, setSite] = useState(initialSite);
  const [open, setOpen] = useState({ profile: true });
  const [dirty, setDirty] = useState({});
  const [conflict, setConflict] = useState(false);
  const [confirmReload, setConfirmReload] = useState(false);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  const onDirty = useCallback((name, v) => setDirty((d) => (d[name] === v || (!v && !d[name]) ? d : { ...d, [name]: v })), []);
  const anyDirty = Object.values(dirty).some(Boolean);

  // Quitter ou recharger l'onglet avec des modifications : alerte native du navigateur.
  useEffect(() => {
    if (!anyDirty) return undefined;
    const h = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [anyDirty]);

  // Navigation interne (BrowserRouter : pas de useBlocker) : un clic sur un lien interne, ou sur une commande marquee
  // data-leaves-page (deconnexion), avec des modifications non enregistrees est suspendu et confirme par dialogue.
  const navigate = useNavigate();
  const [leave, setLeave] = useState(null); // action suspendue, rejouee si l'on confirme
  const replaying = useRef(false);
  useEffect(() => {
    if (!anyDirty) return undefined;
    const h = (e) => {
      if (replaying.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const control = e.target instanceof Element ? e.target.closest('[data-leaves-page]') : null;
      if (control) {
        e.preventDefault();
        e.stopPropagation();
        setLeave(() => () => {
          replaying.current = true;
          control.click();
          replaying.current = false;
        });
        return;
      }
      const a = e.target instanceof Element ? e.target.closest('a[href]') : null;
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      const to = url.pathname + url.search + url.hash;
      if (to === window.location.pathname + window.location.search + window.location.hash) return;
      e.preventDefault();
      e.stopPropagation();
      setLeave(() => () => navigate(to));
    };
    document.addEventListener('click', h, true);
    return () => document.removeEventListener('click', h, true);
  }, [anyDirty, navigate]);

  const version = site.meta.version;
  const reload = () => (anyDirty ? setConfirmReload(true) : onReload());

  return (
    <div className="flex flex-col gap-4">
      {conflict ? (
        <div role="alert" className="rounded-md border border-danger p-4">
          <p className="m-0 text-danger">
            <span aria-hidden="true">! </span>
            {t('conflict.message')}
          </p>
          <Button variant="secondary" className="mt-3" onClick={reload}>
            {t('conflict.reload')}
          </Button>
        </div>
      ) : null}
      {GROUPS.map((g) => (
        <Group key={g.id} group={g} open={!!open[g.id]} onToggle={() => setOpen((o) => ({ ...o, [g.id]: !o[g.id] }))} dirtyCount={g.names.filter((n) => dirty[n]).length}>
          {g.names.map((n) => (
            <div key={n}>
              {g.names.length > 1 ? <h3 className="mb-3 font-display text-lg font-semibold">{t(`section.${n}`)}</h3> : null}
              <SectionEditor
                name={n}
                title={g.names.length > 1 ? t(`section.${n}`) : t(`group.${g.id}`)}
                site={site}
                version={version}
                t={t}
                onDirty={onDirty}
                onConflict={() => setConflict(true)}
                onSaved={(next) => setSite((cur) => ({ ...cur, meta: next.meta }))}
              />
            </div>
          ))}
        </Group>
      ))}
      {confirmReload ? (
        <ConfirmDialog
          title={t('reload.title')}
          body={t('reload.body')}
          confirmLabel={t('reload.confirm')}
          cancelLabel={t('confirm.cancel')}
          onCancel={() => setConfirmReload(false)}
          onConfirm={() => {
            setConfirmReload(false);
            onReload();
          }}
        />
      ) : null}
      {leave ? (
        <ConfirmDialog
          title={t('leave.title')}
          body={t('leave.body')}
          confirmLabel={t('leave.confirm')}
          cancelLabel={t('confirm.cancel')}
          onCancel={() => setLeave(null)}
          onConfirm={() => {
            setLeave(null);
            leave();
          }}
        />
      ) : null}
    </div>
  );
}

export default function Content() {
  const t = useT('adminContent');
  const { status, data, networkError, reload } = useAdminData((signal) => adminApi.get('/api/site/admin', { signal }), []);
  const headingRef = useRef(null);
  useEffect(() => {
    if (status === 'ready') headingRef.current?.focus({ preventScroll: true });
  }, [status]);
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 ref={headingRef} tabIndex={-1} className="font-display text-3xl font-semibold focus:outline-none">
          {t('title')}
        </h1>
        <p className="mt-2 max-w-3xl text-muted">{t('intro')}</p>
      </div>
      {status === 'ready' && data?.site ? <Editor key={data.site.meta.version} site={data.site} onReload={reload} /> : <LoadState status={status === 'ready' ? 'error' : status} networkError={networkError} onRetry={reload} />}
    </div>
  );
}
