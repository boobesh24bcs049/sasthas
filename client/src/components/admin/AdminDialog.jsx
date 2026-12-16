import { useId, useLayoutEffect, useRef } from 'react';

export function AdminDialog({ title, children, onCancel, busy = false, alert = false }) {
  const ref = useRef(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const dialog = ref.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
    };
  }, []);

  return <dialog ref={ref} aria-labelledby={titleId} aria-modal="true" role={alert ? 'alertdialog' : 'dialog'}
    className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto overscroll-contain rounded-3xl border border-charcoal/10 bg-white p-0 text-charcoal shadow-xl backdrop:bg-charcoal/50"
    onCancel={(event) => { event.preventDefault(); if (!busy) onCancel(); }}
    onClick={(event) => { if (event.target === event.currentTarget && !busy) onCancel(); }}>
    <div className="p-5 [overflow-wrap:anywhere]">
      <h2 id={titleId} className="font-serif text-2xl">{title}</h2>
      {children}
    </div>
  </dialog>;
}
