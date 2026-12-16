import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

export function NavigationScroll() {
  const { key, hash, state } = useLocation();
  const keepPosition = state?.preserveScroll === true;
  const navigationType = useNavigationType();
  const positions = useRef(new Map());

  useLayoutEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => { window.history.scrollRestoration = previous; };
  }, []);

  useLayoutEffect(() => {
    const previousTop = navigationType === 'POP' ? positions.current.get(key) : undefined;
    let anchor = hash.slice(1);
    try { anchor = decodeURIComponent(anchor); } catch { /* Use the original fragment. */ }

    const savePosition = () => positions.current.set(key, window.scrollY);
    const restore = () => {
      if (previousTop !== undefined) {
        window.scrollTo(0, previousTop);
        return window.scrollY >= previousTop - 1;
      }
      if (anchor) {
        const target = document.getElementById(anchor);
        if (!target) return false;
        target.scrollIntoView();
        return true;
      }
      if (navigationType !== 'POP' && !keepPosition) window.scrollTo(0, 0);
      return true;
    };

    let observer;
    let timeout;
    const stopRestoring = () => {
      observer?.disconnect();
      window.clearTimeout(timeout);
      window.removeEventListener('wheel', stopRestoring);
      window.removeEventListener('touchstart', stopRestoring);
      window.removeEventListener('keydown', stopRestoring);
    };
    if (!restore()) {
      if (previousTop === undefined) window.scrollTo(0, 0);
      // A destination may render its contents only after the API responds.
      observer = new MutationObserver(() => {
        if (restore()) stopRestoring();
      });
      observer.observe(document.getElementById('root'), { childList: true, subtree: true });
      timeout = window.setTimeout(stopRestoring, 3000);
      window.addEventListener('wheel', stopRestoring, { passive: true });
      window.addEventListener('touchstart', stopRestoring, { passive: true });
      window.addEventListener('keydown', stopRestoring);
    }
    if (previousTop === undefined) savePosition();
    window.addEventListener('scroll', savePosition, { passive: true });
    return () => {
      stopRestoring();
      window.removeEventListener('scroll', savePosition);
    };
  }, [key, hash, navigationType, keepPosition]);

  return null;
}
