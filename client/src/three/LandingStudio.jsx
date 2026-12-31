import { useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import HeroCanvas from './HeroCanvas';

gsap.registerPlugin(ScrollTrigger);

export default function LandingStudio({ frame, collectionGrid, categories, onReady, onUnavailable }) {
  const progress = useRef(0);
  const scene = useRef(null);
  const detail = useRef(null);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    if (!ready) return;
    const lenis = new Lenis({
      autoRaf: false,
      allowNestedScroll: true,
      prevent: (element) => element.tagName === 'DIALOG',
    });
    const tick = (seconds) => lenis.raf(seconds * 1000);
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(tick);

    const syncProgress = (trigger) => { progress.current = trigger.progress; };
    const context = gsap.context(() => {
      const beats = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: frame.current,
          start: 'clamp(top 55%)',
          end: 'clamp(bottom 32%)',
          scrub: true,
          onUpdate: syncProgress,
          onRefresh: syncProgress,
        },
      });
      beats.fromTo(detail.current, { opacity: 0, y: 5 }, { opacity: 1, y: 0, duration: 0.12 }, 0.35)
        .to(scene.current, { opacity: 0, duration: 0.3 }, 0.7);
    }, frame);

    // The active offer can change the position of the arch after the page has loaded.
    const observer = new ResizeObserver(() => ScrollTrigger.refresh());
    observer.observe(frame.current.closest('section'));
    return () => {
      observer.disconnect();
      gsap.ticker.remove(tick);
      lenis.off('scroll', ScrollTrigger.update);
      lenis.destroy();
      context.revert();
    };
  }, [frame, ready]);

  useLayoutEffect(() => {
    const grid = collectionGrid.current;
    if (!ready || !grid) return;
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
  }, [categories, collectionGrid, ready]);

  return <div aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'}`}>
    <div ref={scene} className="absolute inset-0">
      <HeroCanvas scrollProgressRef={progress} onReady={() => { setReady(true); onReady(); }} onUnavailable={onUnavailable} />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-charcoal/90 to-transparent pb-4 pl-4 pr-28 pt-9 text-left text-white sm:pb-5 sm:pl-6">
        <span className="block font-serif text-xl leading-tight">3D studio sample</span>
        <span ref={detail} className="mt-1 block text-sm">Pleats and a gold-trimmed hem</span>
      </div>
    </div>
  </div>;
}
