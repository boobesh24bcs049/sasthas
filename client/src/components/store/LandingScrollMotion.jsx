import { useLayoutEffect } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

gsap.registerPlugin(ScrollTrigger);

export default function LandingScrollMotion({ hero, collectionGrid, categories }) {
  useLayoutEffect(() => {
    const lenis = new Lenis({
      autoRaf: false,
      allowNestedScroll: true,
      prevent: (element) => element.tagName === 'DIALOG',
    });
    const tick = (seconds) => lenis.raf(seconds * 1000);
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(tick);

    // The active offer can shift the collection rail after the page has loaded.
    const observer = new ResizeObserver(() => ScrollTrigger.refresh());
    observer.observe(hero.current);
    return () => {
      observer.disconnect();
      gsap.ticker.remove(tick);
      lenis.off('scroll', ScrollTrigger.update);
      lenis.destroy();
    };
  }, [hero]);

  useLayoutEffect(() => {
    const grid = collectionGrid.current;
    if (!grid) return;
    const context = gsap.context(() => {
      // Keep scroll snap targets and the measured trigger stationary.
      // Animate clipped artwork inside each card so it cannot resize the rail.
      gsap.fromTo(grid.querySelectorAll('[data-collection-visual]'), {
        y: 16, rotationX: -6, scale: 0.97, transformPerspective: 700,
      }, {
        y: 0, rotationX: 0, scale: 1,
        ease: 'none',
        scrollTrigger: { trigger: grid, start: 'clamp(top 98%)', end: 'clamp(top 73%)', scrub: 0.15 },
      });
    }, grid);
    return () => context.revert();
  }, [categories, collectionGrid]);

  return null;
}
