import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CatalogImage } from '../../components/store/CatalogMedia';
import { RevealProductGrid } from '../../components/store/RevealProductGrid';
import { FeaturedOffer } from '../../components/store/FeaturedOffer';
import { StoreIcon } from '../../components/store/StoreIcon';
import { Spinner } from '../../components/common/Spinner';
import { BRAND_MOTTO } from '../../config/constants';
import { storeApi } from '../../services/store';
import { useStoreRefresh } from '../../hooks/useStoreRefresh';
import { useReducedMotion } from '../../hooks/useReducedMotion';

const LandingScrollMotion = lazy(() => import('../../components/store/LandingScrollMotion'));

const editorial = Object.freeze({
  sarees: '/editorial/sarees.webp',
  blouses: '/editorial/blouses.webp',
  'kids-dresses': '/editorial/kids-dresses.webp',
});

function LandingHero({ hero }) {
  return <section ref={hero} className="boutique-hero relative isolate overflow-hidden">
    <div className="mx-auto grid max-w-[80rem] items-center gap-5 px-5 pb-7 pt-7 text-center sm:px-10 md:grid-cols-2 md:gap-8 md:py-10 md:text-left lg:px-20 lg:py-12">
      <div>
        <p className="flex items-center justify-center gap-3 text-xs font-semibold uppercase tracking-[.22em] md:justify-start">
          <span className="h-px w-9 bg-gold" />Indian occasionwear<span className="h-px w-9 bg-gold md:hidden" />
        </p>
        <h1 className="mt-4 font-serif text-[clamp(2.9rem,6.7vw,5.8rem)] leading-[.98] tracking-[-.045em]">
          {BRAND_MOTTO}
        </h1>
        <p className="mx-auto mt-4 max-w-[35ch] leading-relaxed md:mx-0 lg:mt-6 lg:text-lg">
          Sarees, designer blouses and dresses for little ones, all in one boutique.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-5 md:justify-start lg:mt-8 lg:gap-8">
          <Link to="/shop" className="inline-flex min-h-12 items-center gap-3 rounded-full bg-gold px-6 font-semibold transition-colors hover:bg-[#c09b50]">
            Shop all <StoreIcon name="arrow" />
          </Link>
          <Link to="#new-arrivals" className="inline-flex min-h-12 items-center font-medium underline decoration-gold decoration-2 underline-offset-[7px]">New arrivals</Link>
        </div>
        <FeaturedOffer className="mx-auto mt-5 max-w-[35ch] text-left md:mx-0" />
      </div>
      <div aria-hidden="true" className="hero-arch relative mx-auto h-24 w-[64%] max-w-[13rem] sm:h-32 sm:max-w-[17rem] md:aspect-[1.18] md:h-auto md:w-[82%] md:max-w-[23rem]" />
    </div>
    <svg className="absolute inset-x-0 bottom-0 h-3 w-full fill-cream" aria-hidden="true">
      <defs><pattern id="trim" width="32" height="12" patternUnits="userSpaceOnUse"><path d="M0 12Q16 -10 32 12Z" /></pattern></defs>
      <rect width="100%" height="100%" fill="url(#trim)" />
    </svg>
  </section>;
}

function CollectionTiles({ categories, collectionGrid, reducedMotion }) {
  const [edges, setEdges] = useState({ previous: false, next: false });
  const priority = Object.keys(editorial);
  const visible = categories.filter((category) => category.productCount > 0);
  const featured = priority.map((slug) => visible.find((category) => category.slug === slug)).filter(Boolean);
  const remaining = visible.filter((category) => !priority.includes(category.slug));
  const tiles = [...featured, ...remaining];

  useEffect(() => {
    const rail = collectionGrid.current;
    if (!rail) return;
    const sync = () => {
      const previous = rail.scrollLeft > 1;
      const next = rail.scrollWidth - rail.clientWidth - rail.scrollLeft > 1;
      setEdges((current) => current.previous === previous && current.next === next ? current : { previous, next });
    };
    sync();
    rail.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    return () => {
      rail.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
    };
  }, [categories, collectionGrid]);

  const move = (direction) => {
    const rail = collectionGrid.current;
    const [first, second] = rail.children;
    if (!second) return;
    const step = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
    rail.scrollBy({ left: step * direction, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  if (!visible.length) return null;
  return <section className="px-4 py-7 [overflow-wrap:anywhere] sm:px-8 lg:px-12 lg:py-12">
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <h2 className="font-serif text-3xl tracking-tight sm:text-4xl">Shop by category</h2>
      <div className="flex w-full items-center justify-between gap-3 sm:w-auto">
        <Link to="/shop" className="inline-flex min-h-11 shrink-0 items-center gap-2 font-medium text-maroon underline-offset-4 hover:underline">All categories <StoreIcon name="arrow" className="size-4" /></Link>
        {(edges.previous || edges.next) && <div className="flex shrink-0 gap-2">
          <button type="button" aria-label="Previous category" disabled={!edges.previous} onClick={() => move(-1)}
            className="grid size-11 place-items-center rounded-full border border-charcoal/20 bg-white hover:border-gold disabled:opacity-45">
            <StoreIcon name="arrow" className="size-4 rotate-180" />
          </button>
          <button type="button" aria-label="Next category" disabled={!edges.next} onClick={() => move(1)}
            className="grid size-11 place-items-center rounded-full border border-charcoal/20 bg-white hover:border-gold disabled:opacity-45">
            <StoreIcon name="arrow" className="size-4" />
          </button>
        </div>}
      </div>
    </div>
    <div ref={collectionGrid} role="navigation" aria-label="Shop by category"
      className="mt-3 flex snap-x snap-proximity gap-4 overflow-x-auto overflow-y-hidden overscroll-x-contain scroll-px-1 p-1 pb-4 sm:mt-5 sm:gap-5">
      {tiles.map((category) => {
        const image = category.banner?.url ? category.banner
          : category.image?.url ? category.image : { url: editorial[category.slug] };
        return <Link key={category.id || category._id} to={'/category/' + category.slug}
          className="group w-[70%] max-w-xs shrink-0 snap-start overflow-hidden rounded-t-[50%] rounded-b-2xl border border-gold/60 bg-white sm:w-72 lg:w-80">
          <div className="aspect-[1.3] overflow-hidden bg-[#efe3d7]">
            <div data-collection-visual className="size-full">
              <div className="size-full motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105">
                {image.url ? <CatalogImage image={image} sizes="(min-width: 1024px) 320px, (min-width: 640px) 288px, 70vw" />
                  : <span aria-hidden="true" className="grid size-full place-items-center bg-mint/40 font-serif text-6xl">{category.name.slice(0, 1)}</span>}
              </div>
            </div>
          </div>
          <div className="flex min-h-[4.25rem] items-center justify-between gap-3 px-4 py-3 sm:px-5">
            <h3 className="font-serif text-xl text-charcoal sm:text-2xl">{category.name}</h3><StoreIcon name="arrow" className="size-5 shrink-0 text-maroon" />
          </div>
        </Link>;
      })}
    </div>
  </section>;
}

export function Landing() {
  const hero = useRef(null);
  const collectionGrid = useRef(null);
  const reducedMotion = useReducedMotion();
  const [state, setState] = useState({ loading: true, categories: [], products: [] });
  const [revision, refresh] = useStoreRefresh();
  useEffect(() => {
    let current = true;
    Promise.allSettled([storeApi.categories(), storeApi.products('?limit=4&sort=newest')])
      .then(([collections, arrivals]) => {
        if (!current) return;
        setState({
          loading: false,
          categories: collections.status === 'fulfilled' ? collections.value.data : [],
          products: arrivals.status === 'fulfilled' ? arrivals.value.data : [],
          error: collections.status === 'rejected' || arrivals.status === 'rejected',
        });
      });
    return () => { current = false; };
  }, [revision]);

  return <>
    <LandingHero hero={hero} />
    <CollectionTiles categories={state.categories} collectionGrid={collectionGrid} reducedMotion={reducedMotion} />
    {!reducedMotion && <Suspense fallback={null}>
      <LandingScrollMotion hero={hero} collectionGrid={collectionGrid} categories={state.categories} />
    </Suspense>}
    <section id="new-arrivals" aria-labelledby="new-arrivals-title" className="scroll-mt-20 border-y border-charcoal/10 bg-white px-4 py-10 sm:px-8 md:scroll-mt-40 lg:px-12 lg:py-16">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="new-arrivals-title" className="font-serif text-3xl tracking-tight sm:text-4xl">New arrivals</h2>
        <Link to="/new-arrivals" className="inline-flex min-h-11 items-center gap-2 font-medium text-maroon underline-offset-4 hover:underline">View new arrivals <StoreIcon name="arrow" className="size-4" /></Link>
      </div>
      <div className="mt-5">
        {state.loading && <Spinner label="Loading new arrivals…" />}
        {state.error && <div className="mb-5 rounded-lg border border-maroon/20 bg-blush/20 p-4">
          <p role="status">Some catalog information is temporarily unavailable.</p>
          <button type="button" onClick={refresh} className="font-medium text-maroon underline">Try again</button>
        </div>}
        {!!state.products.length && <RevealProductGrid products={state.products} />}
        {!state.loading && !state.error && !state.products.length && <p className="text-charcoal/70">There are no new arrivals yet.</p>}
      </div>
    </section>
  </>;
}
