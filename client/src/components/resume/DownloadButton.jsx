/** Bouton "Telecharger le CV" : lien vers l'API (Content-Disposition: attachment via ?download=1). Largeur max 250 px. */
export default function DownloadButton({ href, children }) {
  return (
    <a
      href={href}
      download
      className="inline-flex w-full max-w-[250px] items-center justify-center rounded-md bg-[var(--color-button)] px-6 py-3 text-center font-semibold text-white shadow-card transition-colors hover:bg-[var(--color-button-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {children}
    </a>
  );
}
