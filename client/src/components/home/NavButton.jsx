import { useNavigate } from 'react-router-dom';
import { useLocalePath } from '../../i18n/useLocalePath.js';
import Button from '../ui/Button.jsx';

/** Bouton-lien interne : vrai <a href> (clic milieu, copie du lien) mais navigation sans rechargement. href = chemin logique, localise ici. */
export default function NavButton({ href: logical, ...rest }) {
  const navigate = useNavigate();
  const href = useLocalePath()(logical);
  const onClick = (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(href);
  };
  return <Button {...rest} href={href} onClick={onClick} />;
}
