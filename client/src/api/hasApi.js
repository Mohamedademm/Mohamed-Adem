/**
 * Faux quand le site est deploye sans serveur : VITE_NO_API=1, pose par scripts/build-prod.mjs tant que vercel.json
 * ne reecrit pas /api. Le formulaire et le CV sont alors remplaces par les profils publics.
 */
export const hasApi = () => import.meta.env.VITE_NO_API !== '1';
