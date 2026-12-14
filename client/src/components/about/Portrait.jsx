import { useT } from '../../i18n/useT.js';
import { portraitSrc } from './skills.js';

/** Portrait (ancien about.png) : seulement si la cle du contenu est un nom de fichier sur ; image locale uniquement. */
export default function Portrait({ portraitKey, name }) {
  const t = useT('aboutV2');
  const src = portraitSrc(portraitKey);
  if (!src) return null;
  return (
    <figure data-section="portrait" data-reveal className="mx-auto m-0 flex w-full max-w-6xl justify-center px-4 py-12 sm:px-6">
      <img src={src} alt={`${t('portrait.alt')} ${name}`} width="400" height="400" loading="lazy" decoding="async" className="h-auto w-full max-w-sm rounded-lg" />
    </figure>
  );
}
