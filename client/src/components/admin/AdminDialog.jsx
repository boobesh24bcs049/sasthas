import { useId, useLayoutEffect, useRef } from 'react';

export function AdminDialog({ title, children, onCancel, busy = false, alert = false }) {
  const ref = useRef(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const dialog = ref.current;
    const overflow = document.body.style.overflow;
    const trigger = document.activeElement;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  return <dialog ref={ref} aria-labelledby={titleId} aria-modal="true" role={alert ? 'alertdialog' : 'dialog'}
    className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[90dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-3xl border border-charcoal/10 bg-white p-0 text-charcoal shadow-xl backdrop:bg-charcoal/50 sm:inset-0 sm:m-auto sm:w-[calc(100%-2rem)] sm:max-w-md sm:rounded-3xl"
    onCancel={(event) => { event.preventDefault(); if (!busy) onCancel(); }}
    onClick={(event) => { if (event.target === event.currentTarget && !busy) onCancel(); }}>
    <div className="p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] [overflow-wrap:anywhere] sm:pb-5">
      <h2 id={titleId} className="font-serif text-2xl">{title}</h2>
      {children}
    </div>
  </dialog>;
}
