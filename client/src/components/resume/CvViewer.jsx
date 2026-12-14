/** Visionneuse native du navigateur (<object>), cadre violet ; repli = lien si le type PDF n'est pas gere (mobile). */
export default function CvViewer({ src, title, fallbackLabel }) {
  return (
    <div className="rounded-lg p-2 sm:p-4" style={{ background: 'var(--section-overlay)' }}>
      <object data={src} type="application/pdf" aria-label={title} className="block h-[75vh] min-h-[420px] w-full rounded-md">
        <p className="p-4">
          <a href={src} className="underline">
            {fallbackLabel}
          </a>
        </p>
      </object>
    </div>
  );
}
