import { useCallback, useEffect, useRef, useState } from 'react';
import { storeApi } from '../../services/store';

export function usePromoCode({ initialCode = '', subtotal, enabled }) {
  const [code, setCode] = useState(initialCode);
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const request = useRef(0);

  const check = useCallback(async (value) => {
    const current = ++request.current;
    setQuote(null);
    setError('');
    setChecking(true);
    try {
      const { data } = await storeApi.coupon(value.trim());
      if (request.current !== current) return;
      if (data.valid) setQuote(data);
      else setError(data.message || 'This code can’t be applied to your bag.');
    } catch (reason) {
      if (request.current === current) setError(reason.message);
    } finally {
      if (request.current === current) setChecking(false);
    }
  }, []);

  useEffect(() => {
    if (initialCode) setCode(initialCode);
    if (enabled && initialCode) check(initialCode);
    else if (!enabled) setChecking(false);
    return () => { request.current += 1; };
  }, [check, enabled, initialCode]);

  const change = (value) => {
    request.current += 1;
    setChecking(false);
    setCode(value);
    setQuote(null);
    setError('');
  };
  const stale = Boolean(quote && quote.subtotal !== subtotal);
  return {
    code, change, check, checking, applied: stale ? null : quote,
    error: stale ? 'Your bag changed. Apply the code again to update your discount.' : error,
  };
}

export function PromoCodeField({ promo, disabled, onApply }) {
  return <form onSubmit={(event) => {
    event.preventDefault();
    if (!disabled && !promo.checking && promo.code.trim()) onApply(promo.code.trim());
  }} className="space-y-2">
    {promo.applied ? <p className="text-sm font-medium">Promo code</p> : <label htmlFor="purchase-promo-code" className="block text-sm font-medium">Promo code</label>}
    {promo.applied ? <div className="flex min-w-0 items-center justify-between gap-2 rounded-lg bg-mint/45 px-3">
      <span role="status" className="min-w-0 break-all text-sm"><strong>{promo.applied.code}</strong> applied</span>
      <button type="button" disabled={disabled} onClick={() => promo.change('')} className="shrink-0 px-2 text-sm font-medium underline underline-offset-4 disabled:opacity-50">Remove</button>
    </div> : <div className="flex gap-2">
      <input
        id="purchase-promo-code"
        value={promo.code}
        onChange={(event) => promo.change(event.target.value)}
        disabled={disabled || promo.checking}
        maxLength={32}
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        aria-describedby={promo.error ? 'purchase-promo-error' : undefined}
        className="field m-0 min-w-0"
        placeholder="Enter a code"
      />
      <button type="submit" disabled={disabled || promo.checking || !promo.code.trim()} className="shrink-0 rounded-lg border border-charcoal/20 px-4 text-sm font-semibold hover:bg-cream disabled:opacity-50">
        {promo.checking ? 'Checking…' : 'Apply'}
      </button>
    </div>}
    {promo.error && <p id="purchase-promo-error" role="alert" className="text-sm text-maroon">{promo.error}</p>}
  </form>;
}
