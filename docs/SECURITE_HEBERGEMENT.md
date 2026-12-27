# Securite : decisions d'hebergement (non codees)

Ces points dependent de l'hebergeur et du produit ; a valider en navigateur reel avant activation.

## Commande de build
Configurer l'hebergeur avec `npm run build:prod` et la variable `VITE_SITE_URL` (origine https seule, sans chemin ni identifiants). `npm run build` seul publie `robots.txt` et `sitemap.xml` factices (`example.invalid`) sans prerendu : ne jamais l'utiliser pour la production.

## En-tetes proposes
- `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self' data: https:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`
  - Le JSON-LD (`application/ld+json`) n'a pas besoin de nonce. `style-src-attr 'unsafe-inline'` couvre les 27 `style="pointer-events:none"` (Starfield) et les 2 styles du champ piege du formulaire ; a retirer en les remplacant par des classes (`pointer-events-none`, `sr-only`).
  - API sur une autre origine : l'ajouter a `connect-src`, mais le cookie `SameSite=Strict` exige le meme site : preferer un proxy `/api` sur la meme origine. Resserrer `img-src` aux hotes d'images connus.
  - Ne PAS activer `require-trusted-types-for` (React ecrit innerHTML).
- `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Cross-Origin-Opener-Policy: same-origin`
- `/admin*` : `Cache-Control: no-store`, `X-Robots-Tag: noindex`
- `/assets/*` : `Cache-Control: public, max-age=31536000, immutable` ; `.html` : `Cache-Control: no-cache`

## Residuel (decision produit)
- Messages de contact : pas de plafond global ni de purge/TTL (RGPD) ; a decider (duree de conservation, ex. index TTL MongoDB).
- Montee vitest 3 -> 5 (3 alertes `npm audit` dans la chaine de test uniquement).

## Etat dans `vercel.json` (T9.12, sans A1)
- CSP livree en `Content-Security-Policy-Report-Only` (observer avant d'imposer). Mesure du build : 0 `<style>`, 0 script inline (hors JSON-LD, non execute), 1 attribut `style="pointer-events:none"` dans le prerendu -> seul `style-src-attr 'unsafe-inline'` est tolere ; tout le reste sans `unsafe-inline`. `object-src 'self' blob:` pour la visionneuse PDF (`<object>`). `img-src 'self' data:` : l'ancienne proposition `https:` est retiree, a rouvrir si une image distante est ajoutee.
- Ajoutes : `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin`, `/admin*` en `X-Robots-Tag: noindex, nofollow` + `Cache-Control: no-store`.
- Non fait : HSTS (a poser une fois le domaine https fixe), passage de la CSP en mode bloquant, `frame-ancestors` est ignore en Report-Only (X-Frame-Options DENY couvre).
