import { useT } from '../../i18n/useT.js';

/** Titre de la page (h1 unique). Le contenu des sections vient de SiteContext (KnowWho, Hobbies, SkillGrid...). */
export default function Intro() {
  const t = useT('about');
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-16 sm:px-6 sm:pt-20">
      <h1 id="about-title" className="page-title">
        {t('title')}
      </h1>
    </div>
  );
}
