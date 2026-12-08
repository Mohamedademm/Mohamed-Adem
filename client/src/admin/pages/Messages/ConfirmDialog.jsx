import { useEffect, useId, useRef } from 'react';
import Button from '../../../components/ui/Button.jsx';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Dialogue de confirmation accessible (role=alertdialog) : focus initial sur "Annuler" (action sure),
 * focus piege dans le dialogue, Echap = annuler, focus restitue a l'element declencheur a la fermeture.
 * Reutilise tel quel par la gestion des projets.
 */
export default function ConfirmDialog({ title, body, confirmLabel, cancelLabel, busy = false, error = null, onConfirm, onCancel }) {
  const titleId = useId();
  const bodyId = useId();
  const ref = useRef(null);
  const cancelRef = useRef(null);

  useEffect(() => {
    const opener = document.activeElement;
    cancelRef.current?.focus();
    // Fond inerte : tout ce qui n'est pas sur le chemin du dialogue (freres de chaque ancetre) recoit `inert`.
    const inerted = [];
    for (let node = ref.current; node && node !== document.body; node = node.parentElement) {
      for (const sibling of node.parentElement?.children ?? []) {
        if (sibling !== node && !sibling.hasAttribute('inert')) {
          sibling.setAttribute('inert', '');
          inerted.push(sibling);
        }
      }
    }
    return () => {
      inerted.forEach((el) => el.removeAttribute('inert'));
      if (opener && typeof opener.focus === 'function' && document.contains(opener)) opener.focus();
    };
  }, []);

  // Pendant l'action, les boutons sont desactives : le focus reste dans le dialogue (sur le dialogue lui-meme),
  // puis revient sur "Annuler" si l'action echoue et que le dialogue reste ouvert.
  const wasBusy = useRef(false);
  useEffect(() => {
    if (busy) {
      ref.current?.focus();
      wasBusy.current = true;
    } else if (wasBusy.current) {
      wasBusy.current = false;
      cancelRef.current?.focus();
    }
  }, [busy]);

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      e.preventDefault();
      if (!busy) onCancel();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = [...ref.current.querySelectorAll(FOCUSABLE)];
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    } else if (!ref.current.contains(document.activeElement)) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4"
      data-testid="dialog-backdrop"
      // Un clic sur le fond ne doit pas faire perdre le focus (sinon Echap n'atteindrait plus le dialogue).
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          e.preventDefault();
          ref.current?.focus();
        }
      }}
    >
      <div
        ref={ref}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className="my-auto w-full max-w-md rounded-lg border border-border bg-bg-elevated p-6 shadow-md outline-none"
      >
        <h2 id={titleId} className="font-display text-xl font-semibold">
          {title}
        </h2>
        <p id={bodyId} className="mt-2 text-muted">
          {body}
        </p>
        {error ? (
          <p role="alert" className="mt-4 rounded-md border border-danger px-3 py-2 text-danger">
            <span aria-hidden="true">! </span>
            {error}
          </p>
        ) : null}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button ref={cancelRef} variant="secondary" onClick={onCancel} disabled={busy} data-cancel>
            {cancelLabel}
          </Button>
          <Button variant="secondary" onClick={onConfirm} disabled={busy} className="border-danger font-bold text-danger hover:border-danger">
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
