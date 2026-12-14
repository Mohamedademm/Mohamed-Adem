import { createContext, useContext, useEffect, useSyncExternalStore } from 'react';
import { getSite, getSiteSnapshot } from '../api/site.js';

// Magasin de module : un seul appel API par chargement de page, partage par tous les composants.
// Le serveur (prerendu) et l'hydratation lisent le snapshot synchrone ; l'API remplace ensuite le contenu (meme forme : pas de saut).
const SNAPSHOT = getSiteSnapshot();
let current = SNAPSHOT;
let started = false;
const listeners = new Set();

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const getClientSnapshot = () => current;
const getServerSnapshot = () => SNAPSHOT;

function start() {
  if (started || typeof window === 'undefined') return;
  started = true;
  getSite()
    .then((site) => {
      if (JSON.stringify(site) === JSON.stringify(current)) return;
      current = site;
      listeners.forEach((fn) => fn());
    })
    .catch(() => {});
}

/** Tests uniquement : remet le magasin a l'etat initial. */
export function __resetSiteStore() {
  current = SNAPSHOT;
  started = false;
}

const SiteContext = createContext(null);

/** `value` fourni (tests, apercu admin) : pas d'appel API. Sans fournisseur, useSite() fonctionne quand meme. */
export function SiteProvider({ value = null, children }) {
  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export function useSite() {
  const injected = useContext(SiteContext);
  const live = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
  useEffect(() => {
    if (!injected) start();
  }, [injected]);
  return injected ?? live;
}
