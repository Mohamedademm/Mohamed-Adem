import { useEffect, useState } from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import Provisional from '../../content/Provisional.jsx';
import { useSite } from '../../content/SiteContext.jsx';
import { useT } from '../../i18n/useT.js';

const EMAIL_RE = /^[^\s@?&#,;<>"'%]+@[^\s@?&#,;<>"'%]+\.[^\s@?&#,;<>"'%]+$/;
const PHONE_RE = /^\+?[0-9 ().-]{5,25}$/;

/** E-mail / telephone / ville du contenu du site. Valeurs affichees SEULEMENT si fournies par l'API (donc visibles)
 *  et uniquement apres montage : jamais ecrites dans le HTML prerendu. */
export default function ContactInfo() {
  const t = useT('contact');
  const site = useSite();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const contact = site?.contact ?? {};
  const email = mounted && contact.email?.visible !== false ? contact.email?.value : undefined;
  const phone = mounted && contact.phone?.visible !== false ? contact.phone?.value : undefined;
  const okEmail = typeof email === 'string' && EMAIL_RE.test(email) ? email : null;
  const okPhone = typeof phone === 'string' && PHONE_RE.test(phone) ? phone : null;
  const city = typeof contact.city === 'string' ? contact.city : '';
  const row = 'm-0 flex items-center gap-2';
  return (
    <div>
      {city && (
        <p className={row}>
          <MapPin aria-hidden="true" size={16} />
          <span className="sr-only">{t('info.city')} : </span>
          {city}
        </p>
      )}
      {okEmail && (
        <p className={row}>
          <Mail aria-hidden="true" size={16} />
          <span className="sr-only">{t('info.email')} : </span>
          <a href={`mailto:${okEmail}`}>{okEmail}</a>
        </p>
      )}
      {okPhone && (
        <p className={row}>
          <Phone aria-hidden="true" size={16} />
          <span className="sr-only">{t('info.phone')} : </span>
          <a href={`tel:${okPhone.replace(/[^+\d]/g, '')}`}>{okPhone}</a>
        </p>
      )}
      {!okEmail && <Provisional id="contact.email" />}
    </div>
  );
}
