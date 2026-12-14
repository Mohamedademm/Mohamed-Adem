import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import GlassCard from '../../../components/ui/GlassCard.jsx';
import Tag from '../../../components/ui/Tag.jsx';
import { useT } from '../../../i18n/useT.js';
import { adminApi } from '../../../api/admin.js';
import { LoadState, useFormatDate } from '../Messages/shared.jsx';
import { useAdminData } from '../Messages/useAdminData.js';
import { fill, useFormatDay, useFormatSize } from '../Cv/files.js';

const load = async (signal) => {
  const [projects, messages, cv] = await Promise.all([
    adminApi.get('/api/projects/admin', { signal }),
    adminApi.get('/api/messages?page=1&limit=5', { signal }),
    // La carte CV est facultative : 404 (aucun CV publie) ou echec = carte "aucun CV", jamais une erreur de page.
    adminApi.get('/api/cv', { signal }).catch((err) => {
      if (signal?.aborted) throw err;
      return null;
    }),
  ]);
  const items = Array.isArray(projects?.items) ? projects.items : [];
  const published = items.filter((p) => p.published !== false).length;
  return {
    published,
    drafts: items.length - published,
    unread: Number(messages?.unread) || 0,
    latest: Array.isArray(messages?.messages) ? messages.messages : [],
    cv: cv?.cv && typeof cv.cv === 'object' ? { size: cv.cv.size, publishedAt: cv.cv.publishedAt } : null,
  };
};

function Counter({ label, value }) {
  return (
    <GlassCard as="li" className="list-none">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-display text-4xl font-semibold">{value}</p>
    </GlassCard>
  );
}

export default function Dashboard() {
  const t = useT('admin');
  const tCv = useT('adminCv');
  const day = useFormatDay();
  const size = useFormatSize();
  const fmt = useFormatDate();
  const { status, data, networkError, reload } = useAdminData(load, []);
  const titleRef = useRef(null);
  // Apres la connexion (et a chaque arrivee), le focus va sur le titre : jamais sur le body.
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className="space-y-8">
      <h1 ref={titleRef} tabIndex={-1} className="font-display text-3xl font-semibold outline-none">
        {t('dashboard.title')}
      </h1>
      {status !== 'ready' ? (
        <LoadState status={status} networkError={networkError} onRetry={reload} />
      ) : (
        <>
          <ul className="grid gap-4 p-0 sm:grid-cols-3">
            <Counter label={t('dashboard.projectsPublished')} value={data.published} />
            <Counter label={t('dashboard.projectsDrafts')} value={data.drafts} />
            <Counter label={t('dashboard.messagesUnread')} value={data.unread} />
          </ul>
          <GlassCard as="section" aria-labelledby="cv-card-title">
            <h2 id="cv-card-title" className="font-display text-xl font-semibold">
              {tCv('dashboard.title')}
            </h2>
            <p className="mt-1 text-muted">
              {data.cv ? fill(tCv('dashboard.meta'), { date: day(data.cv.publishedAt), size: size(data.cv.size) }) : tCv('dashboard.none')}
            </p>
            <Link to="/admin/cv" className="mt-2 inline-flex min-h-touch items-center text-accent underline underline-offset-4">
              {tCv('dashboard.manage')}
            </Link>
          </GlassCard>
          <section aria-labelledby="latest-title">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="latest-title" className="font-display text-xl font-semibold">
                {t('dashboard.latestMessages')}
              </h2>
              <Link to="/admin/messages" className="inline-flex min-h-touch items-center text-accent underline underline-offset-4">
                {t('nav.messages')}
              </Link>
            </div>
            {data.latest.length === 0 ? (
              <p className="mt-3 text-muted">{t('messages.empty')}</p>
            ) : (
              <ul className="mt-3 space-y-2 p-0">
                {data.latest.map((m) => (
                  <li key={m.id} className="list-none rounded-md border border-border bg-surface p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Tag tone={m.read ? 'neutral' : 'accent'} icon={m.read ? '✓' : '●'}>
                        {m.read ? t('messages.read') : t('messages.unread')}
                      </Tag>
                      <span className="min-w-0 break-words font-medium">{String(m.subject)}</span>
                    </div>
                    <p className="mt-1 break-words text-sm text-muted">
                      {String(m.name)} · {fmt(m.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
