import { useEffect, useState } from 'react';
import { storeApi } from '../services/store';

export function useOrderQuote(ready, code, subtotal) {
  const [quote, setQuote] = useState({});
  const [version, setVersion] = useState(0);
  useEffect(() => {
    // A coupon recheck can change the discount even when the subtotal stays the same.
    if (!ready) {
      setQuote({});
      return;
    }
    let current = true;
    storeApi.orderQuote(code).then(({ data }) => {
      if (current) setQuote({ data, code, subtotal, version });
    }).catch((reason) => {
      if (current) setQuote({ error: reason.message, code, subtotal, version });
    });
    return () => { current = false; };
  }, [ready, code, subtotal, version]);

  const current = ready && quote.code === code && quote.subtotal === subtotal && quote.version === version;
  const error = current && (quote.error || (quote.data?.subtotal !== subtotal
    ? 'Your bag changed. Review your items and try again.' : ''));
  return {
    data: current && !error ? quote.data : null, error,
    reload: () => setVersion((value) => value + 1),
  };
}
