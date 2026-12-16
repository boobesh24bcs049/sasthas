import { useEffect, useRef } from 'react';

export function ConfirmDialog({ title, description, confirmLabel = 'Confirm', onCancel, onConfirm, error, busy = false, confirmDisabled = false }) {
  const cancelButton = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    cancelButton.current?.focus();
    return () => previous?.focus();
  }, []);
  useEffect(() => {
    const closeOnEscape = (event) => { if (event.key === 'Escape' && !busy) onCancel(); };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [onCancel, busy]);

  return <div className="fixed inset-0 z-50 grid place-items-center bg-charcoal/50 p-4" onMouseDown={(event) => { if (!busy && event.target === event.currentTarget) onCancel(); }}>
    <section role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-description" className="w-full max-w-md rounded-3xl border border-charcoal/10 bg-white p-5 shadow-xl">
      <h2 id="confirm-title" className="font-serif text-2xl">{title}</h2>
      <p id="confirm-description" className="mt-2 text-charcoal">{description}</p>
      {error && <p role="alert" className="mt-2 text-maroon">{error}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-3"><button ref={cancelButton} type="button" disabled={busy} onClick={onCancel} className="min-h-11 rounded-full border border-charcoal/20 px-5 disabled:opacity-50">Cancel</button><button type="button" disabled={busy || confirmDisabled} onClick={onConfirm} className="min-h-11 rounded-full border border-maroon px-5 text-maroon disabled:opacity-50">{busy ? 'Working…' : confirmLabel}</button></div>
    </section>
  </div>;
}
