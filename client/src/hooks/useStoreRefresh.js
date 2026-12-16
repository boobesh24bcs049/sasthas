import { useEffect, useReducer } from 'react';

export function useStoreRefresh() {
  const [revision, refresh] = useReducer((value) => value + 1, 0);
  useEffect(() => {
    const restored = (event) => { if (event.persisted) refresh(); };
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', restored);
    return () => {
      window.removeEventListener('focus', refresh);
      window.removeEventListener('pageshow', restored);
    };
  }, []);
  return [revision, refresh];
}
