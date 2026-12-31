import { useEffect, useState } from 'react';
import { hasApi } from '../api/hasApi.js';
import CvViewer from '../components/resume/CvViewer.jsx';
import DownloadButton from '../components/resume/DownloadButton.jsx';
import { cvFileUrl, getCvMeta } from '../components/resume/cv.js';
import { SocialLinkList } from '../components/home/SocialLinks.jsx';
import { useT } from '../i18n/useT.js';
import Seo from '../seo/Seo.jsx';

/**
 * Premier rendu (prerendu et hydratation) : titre, description et lien de telechargement sans ?v (SEO).
 * Apres le chargement des metadonnees : 'ok' (visionneuse + ?v=sha8) ou 'none' (message, bouton masque).
 */
export default function Resume() {
  const t = useT('resume');
  const tContact = useT('contact');
  const api = hasApi();
  const [state, setState] = useState({ status: api ? 'init' : 'none', cv: null });

  useEffect(() => {
    if (!api) return undefined;
    const ctrl = new AbortController();
    getCvMeta({ signal: ctrl.signal })
      .then((cv) => setState(cv ? { status: 'ok', cv } : { status: 'none', cv: null }))
      .catch(() => {});
    return () => ctrl.abort();
  }, [api]);

  const sha = state.cv?.sha256;
  const download = cvFileUrl(sha, { download: true });
  const button = state.status === 'none' ? null : <DownloadButton href={download}>{t('download')}</DownloadButton>;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <Seo route="resume" path="/resume" />
      <h1 className="page-title">{t('title')}</h1>
      {api ? <p className="mb-6 max-w-prose text-muted">{t('intro')}</p> : null}
      {button ? <div className="mb-6 flex justify-center">{button}</div> : null}
      {state.status === 'ok' ? <CvViewer src={cvFileUrl(sha)} title={t('viewer')} fallbackLabel={t('fallback')} /> : null}
      {state.status === 'none' ? (
        <p role="status" className="rounded-lg p-6 text-center" style={{ background: 'var(--section-overlay)' }}>
          {t('unavailable')}
        </p>
      ) : null}
      {api ? null : <SocialLinkList newTabLabel={tContact('social.newTab')} className="mt-6 flex-wrap justify-center" />}
      {state.status === 'ok' && button ? <div className="mt-6 flex justify-center">{button}</div> : null}
    </div>
  );
}
