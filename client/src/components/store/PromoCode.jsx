import { useEffect, useState } from 'react';
import { storeApi } from '../../services/store';

export function usePromoCode({ initialCode = '', subtotal, enabled }) {
  const [code, setCode] = useState(initialCode);
  const [request, setRequest] = useState(() => initialCode ? { code: initialCode } : null);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!enabled || !request) {
      setResult(null);
      return;
    }
    let current = true;
    storeApi.coupon(request.code).then(({ data }) => {
      if (!current) return;
      if (data.subtotal !== subtotal) {
        setResult({ request, subtotal, error: 'Your bag changed. Review your items and apply the code again.' });
      } else if (data.valid) setResult({ request, subtotal, applied: data });
      else setResult({ request, subtotal, error: data.message || 'This code can’t be applied to your bag.' });
    }).catch((reason) => {
      if (current) setResult({ request, subtotal, error: reason.message });
    });
    return () => { current = false; };
  }, [enabled, request, subtotal]);

  const change = (value) => {
    setCode(value);
    setRequest(null);
  };
  const current = enabled && result?.request === request && result?.subtotal === subtotal;
  return {
    code, change, check: (value) => setRequest({ code: value.trim() }),
    checking: Boolean(enabled && request && !current),
    applied: current ? result.applied : null,
    error: current ? result.error : '',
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
        minLength={2}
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
