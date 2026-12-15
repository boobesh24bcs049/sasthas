import { useEffect, useState } from 'react';

export function Spinner({ label = 'Loading…', delay = 200, fullPage = false, retry }) {
  const [show, setShow] = useState(delay === 0);
  const [showSlowMessage, setShowSlowMessage] = useState(false);
  useEffect(() => {
    const showTimer = setTimeout(() => setShow(true), delay);
    const slowTimer = setTimeout(() => setShowSlowMessage(true), 8000);
    return () => { clearTimeout(showTimer); clearTimeout(slowTimer); };
  }, [delay]);

  const size = fullPage ? 'min-h-[60dvh]' : 'min-h-24';
  if (!show) return <div className={size} aria-hidden="true" />;

  return <div role="status" aria-live="polite" className={`grid place-items-center ${size}`}>
    <div className="flex flex-col items-center gap-3">
      <span aria-hidden="true" className="size-10 animate-spin rounded-full border-4 border-gold/25 border-t-gold motion-reduce:animate-none" />
      <span className="text-sm text-charcoal/75">{showSlowMessage ? 'Still loading… check your connection' : label}</span>
      {showSlowMessage && retry && <button type="button" onClick={retry} className="min-h-11 rounded-full bg-gold px-5 text-sm font-medium">Try again</button>}
    </div>
  </div>;
}
