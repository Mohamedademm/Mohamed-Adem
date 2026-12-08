import { Link } from 'react-router-dom';
import { useLocalePath } from './useLocalePath.js';

/** <Link> interne public : `path` est un chemin logique ('/projects/x'), prefixe par la langue courante. */
export default function LocalizedLink({ path, ...rest }) {
  const lp = useLocalePath();
  return <Link {...rest} to={lp(path)} />;
}
