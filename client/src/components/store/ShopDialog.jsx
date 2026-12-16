import { useId, useLayoutEffect, useRef } from 'react';

export function ShopDialog({ title, children, onClose }) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const focused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();

    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      if (focused instanceof HTMLElement && focused.isConnected) focused.focus({ preventScroll: true });
    };
  }, []);

  return <dialog
    ref={dialogRef}
    aria-labelledby={titleId}
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-2xl bg-cream p-0 text-charcoal shadow-2xl backdrop:bg-charcoal/60 sm:inset-0 sm:m-auto sm:max-w-lg sm:rounded-2xl"
  >
    <div className="px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:pb-6">
      <div className="mb-4 flex items-center justify-between gap-4 border-b border-charcoal/15 pb-3">
        <h2 id={titleId} className="min-w-0 break-words font-serif text-2xl">{title}</h2>
        <button type="button" aria-label="Close dialog" onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-full border border-charcoal/20 text-2xl leading-none">×</button>
      </div>
      {children}
    </div>
  </dialog>;
}
