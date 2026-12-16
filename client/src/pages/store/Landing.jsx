import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RevealProductGrid } from '../../components/store/RevealProductGrid';
import { StoreIcon } from '../../components/store/StoreIcon';
import { Spinner } from '../../components/common/Spinner';
import { storeApi } from '../../services/store';
import { useStoreRefresh } from '../../hooks/useStoreRefresh';

const editorial = Object.freeze({
  sarees: '/editorial/sarees.webp',
  blouses: '/editorial/blouses.webp',
  'kids-dresses': '/editorial/kids-dresses.webp',
});
const photo = '/editorial/saree-courtyard.webp';

function LandingHero() {
  return <section className="bg-[#f2e6d9] sm:overflow-hidden md:grid md:grid-cols-[.83fr_1fr]">
    <div className="flex min-w-0 flex-col justify-center px-5 py-10 sm:px-8 md:px-10 md:py-14 lg:px-16 xl:px-20">
      <p className="text-xs font-semibold uppercase tracking-[.24em] text-walnut">Indian occasionwear</p>
      <h1 className="mt-4 max-w-xl font-serif text-[clamp(2.75rem,6.3vw,6rem)] leading-[.96] tracking-[-.045em] text-charcoal">Dress for the moments that matter.</h1>
      <p className="mt-5 max-w-[34ch] text-base leading-relaxed text-charcoal/80 sm:text-lg">Discover sarees, tailored blouses, and celebration looks for little ones.</p>
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <Link to="/shop" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-maroon px-6 py-2 font-medium text-white hover:bg-[#551722]">Shop all <StoreIcon name="arrow" className="size-4" /></Link>
        <Link to="/new-arrivals" className="inline-flex min-h-12 items-center rounded-full border border-charcoal/30 px-5 font-medium hover:bg-white/50">New arrivals</Link>
      </div>
    </div>
    <div className="relative aspect-[1.22] min-w-0 overflow-hidden bg-[#bbae91] md:aspect-auto md:min-h-[29rem] xl:min-h-[35rem]">
      <img src={photo} alt="Editorial portrait of a model in a maroon saree in a sunlit courtyard" width="1254" height="1254" fetchPriority="high" className="absolute inset-0 size-full object-cover object-[center_35%]" />
    </div>
  </section>;
}

function CollectionTiles({ categories }) {
  const priority = Object.keys(editorial);
  const visible = categories.filter((category) => category.productCount > 0);
  const featured = priority.map((slug) => visible.find((category) => category.slug === slug)).filter(Boolean);
  const remaining = visible.filter((category) => !priority.includes(category.slug));
  const tiles = [...featured, ...remaining.filter((category) => category.banner?.url)].slice(0, 3);
  const more = visible.filter((category) => !tiles.includes(category));

  if (!visible.length) return null;
  return <section className="px-5 py-10 sm:px-8 lg:px-12 lg:py-16">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <h2 className="font-serif text-3xl tracking-tight sm:text-4xl">Shop by category</h2>
      <Link to="/shop" className="inline-flex min-h-11 items-center gap-2 font-medium text-maroon underline-offset-4 hover:underline">All categories <StoreIcon name="arrow" className="size-4" /></Link>
    </div>
    {!!tiles.length && <div className="mt-5 grid gap-4 sm:grid-cols-3 sm:gap-5">
      {tiles.map((category) => {
        const source = category.banner?.url || editorial[category.slug];
        return <Link key={category.id || category._id} to={'/category/' + category.slug} className="group overflow-hidden rounded-xl border border-charcoal/10 bg-white">
          <div className="aspect-[1.46] overflow-hidden bg-[#efe3d7]">
            <img src={source} alt={category.banner?.alt || ''} loading="lazy" decoding="async" className="size-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105" />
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
    <LandingHero />
    <CollectionTiles categories={state.categories} />
    <section className="border-y border-charcoal/10 bg-white px-5 py-10 sm:px-8 lg:px-12 lg:py-16">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-serif text-3xl tracking-tight sm:text-4xl">New arrivals</h2>
        <Link to="/new-arrivals" className="inline-flex min-h-11 items-center gap-2 font-medium text-maroon underline-offset-4 hover:underline">View new arrivals <StoreIcon name="arrow" className="size-4" /></Link>
      </div>
      <div className="mt-5">
        {state.loading && <Spinner label="Loading new arrivals…" />}
        {state.error && <div className="mb-5 rounded-lg border border-maroon/20 bg-blush/20 p-4">
          <p role="status">Some catalog information is temporarily unavailable.</p>
          <button type="button" onClick={refresh} className="font-medium text-maroon underline">Try again</button>
        </div>}
        {!!state.products.length && <RevealProductGrid products={state.products} className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-4" />}
        {!state.loading && !state.error && !state.products.length && <p className="text-charcoal/70">There are no new arrivals yet.</p>}
      </div>
    </section>
  </>;
}
