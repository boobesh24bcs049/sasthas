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
import { useWebGLSupport } from '../../hooks/useWebGLSupport';
import { CanvasBoundary } from '../../three/CanvasBoundary';

const LandingStudio = lazy(() => import('../../three/LandingStudio'));

const editorial = Object.freeze({
  sarees: '/editorial/sarees.webp',
  blouses: '/editorial/blouses.webp',
  'kids-dresses': '/editorial/kids-dresses.webp',
});
const photo = '/editorial/saree-courtyard.webp';

function LandingHero({ collectionGrid, categories }) {
  const reducedMotion = useReducedMotion();
  const supported = useWebGLSupport(!reducedMotion);
  const [studioFailed, setStudioFailed] = useState(false);
  const [photoOnly, setPhotoOnly] = useState(false);
  const [hasSeenStudio, setHasSeenStudio] = useState(false);
  const frame = useRef(null);
  const showStudio = supported && !reducedMotion && !studioFailed;
  return <section className="boutique-hero relative isolate overflow-hidden">
    <div className="mx-auto grid max-w-[80rem] items-center gap-7 px-5 pb-9 pt-8 text-center sm:px-10 md:grid-cols-2 md:gap-8 md:py-12 md:text-left lg:px-20 lg:py-14">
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
      <div ref={frame} className="hero-arch relative mx-auto w-[86%] max-w-[28rem] md:w-[95%]">
        <div className="relative overflow-hidden rounded-[inherit]" role="img"
          aria-label={showStudio && hasSeenStudio && !photoOnly ? '3D studio sample of a maroon dress with gold-trimmed pleats' : 'Model in a maroon saree in a sunlit courtyard'}>
          <img src={photo} alt="" width="1254" height="1254"
            fetchPriority="high" className="aspect-[.91] h-auto w-full object-cover object-[85%_center] md:aspect-[.87]" />
          {showStudio && !photoOnly && <CanvasBoundary onUnavailable={() => setStudioFailed(true)}>
            <Suspense fallback={null}>
              <LandingStudio frame={frame} collectionGrid={collectionGrid} categories={categories}
                onReady={() => setHasSeenStudio(true)} onUnavailable={() => setStudioFailed(true)} />
            </Suspense>
          </CanvasBoundary>}
        </div>
        {showStudio && hasSeenStudio && <button type="button" onClick={() => setPhotoOnly(!photoOnly)}
          className="absolute bottom-3 right-3 min-h-11 rounded-full border border-gold/60 bg-cream px-3 text-sm font-medium text-charcoal hover:bg-white">
          {photoOnly ? 'Show 3D' : 'Show photo'}
        </button>}
      </div>
    </div>
    <svg className="absolute inset-x-0 bottom-0 h-3 w-full fill-cream" aria-hidden="true">
      <defs><pattern id="trim" width="32" height="12" patternUnits="userSpaceOnUse"><path d="M0 12Q16 -10 32 12Z" /></pattern></defs>
      <rect width="100%" height="100%" fill="url(#trim)" />
    </svg>
  </section>;
}

function CollectionTiles({ categories, collectionGrid }) {
  const priority = Object.keys(editorial);
  const visible = categories.filter((category) => category.productCount > 0);
  const featured = priority.map((slug) => visible.find((category) => category.slug === slug)).filter(Boolean);
  const remaining = visible.filter((category) => !priority.includes(category.slug));
  const tiles = [...featured, ...remaining.filter((category) => category.banner?.url)].slice(0, 3);
  const more = visible.filter((category) => !tiles.includes(category));

  if (!visible.length) return null;
  return <section className="px-4 py-10 [overflow-wrap:anywhere] sm:px-8 lg:px-12 lg:py-16">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <h2 className="font-serif text-3xl tracking-tight sm:text-4xl">Shop by category</h2>
      <Link to="/shop" className="inline-flex min-h-11 items-center gap-2 font-medium text-maroon underline-offset-4 hover:underline">All categories <StoreIcon name="arrow" className="size-4" /></Link>
    </div>
    {!!tiles.length && <div ref={collectionGrid} className="mt-5 grid gap-4 sm:grid-cols-3 sm:gap-5">
      {tiles.map((category) => {
        const image = category.banner?.url ? category.banner : { url: editorial[category.slug] };
        return <Link key={category.id || category._id} to={'/category/' + category.slug} className="group overflow-hidden rounded-t-[50%] rounded-b-2xl border border-gold/60 bg-white">
          <div className="aspect-[1.1] overflow-hidden bg-[#efe3d7]">
            <div className="size-full motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105">
              <CatalogImage image={image} sizes="(min-width: 640px) 33vw, 100vw" />
            </div>
          </div>
          <div className="flex min-h-[4.25rem] items-center justify-between gap-3 px-4 py-3 sm:px-5">
            <h3 className="font-serif text-xl text-charcoal sm:text-2xl">{category.name}</h3><StoreIcon name="arrow" className="size-5 shrink-0 text-maroon" />
          </div>
        </Link>;
      })}
    </div>}
    {!!more.length && <div className="mt-5 flex flex-wrap gap-2" aria-label="More categories">
      {more.map((category) => <Link key={category.id || category._id} to={'/category/' + category.slug} className="inline-flex min-h-11 items-center rounded-full border border-charcoal/20 bg-white px-4 text-sm font-medium hover:border-maroon hover:text-maroon">{category.name}</Link>)}
    </div>}
  </section>;
}

export function Landing() {
  const collectionGrid = useRef(null);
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
    <LandingHero collectionGrid={collectionGrid} categories={state.categories} />
    <CollectionTiles categories={state.categories} collectionGrid={collectionGrid} />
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
