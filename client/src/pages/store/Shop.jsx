import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { PageState } from '../../components/common/PageState';
import { RevealProductGrid } from '../../components/store/RevealProductGrid';
import { useCart } from '../../store/cart';
import { storeApi } from '../../services/store';

export function Shop() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const [state, setState] = useState({ loading: true });
  const search = params.get('search') || '';
  const sort = params.get('sort') || 'newest';
  const subtotal = useCart((cart) => cart.subtotal);
  const load = () => {
    setState({ loading: true });
    const query = `?limit=40&sort=${sort}${search ? `&search=${encodeURIComponent(search)}` : ''}${slug ? `&category=${slug}` : ''}`;
    Promise.all([storeApi.categories(), storeApi.products(query)])
      .then(([categories, products]) => setState({ categories: categories.data, products: products.data }))
      .catch((error) => setState({ error: error.message }));
  };
  useEffect(load, [slug, search, sort]);
  const updateParams = (next) => setParams((current) => {
    Object.entries(next).forEach(([key, value]) => value ? current.set(key, value) : current.delete(key));
    return current;
  });

  if (state.loading) return <PageState variant="skeleton" />;
  if (state.error) return <PageState type="error" message={state.error} retry={load} />;
  const selectedCategory = slug ? state.categories.find((item) => item.slug === slug) : null;
  const title = selectedCategory?.name || (slug ? 'Collection' : 'Shop all');

  return <section className="pb-12">
    <div className="border-b border-charcoal/10 bg-peach/25 px-5 py-5 md:px-12">
      <div className="flex max-w-7xl flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-sm font-medium text-charcoal/85"><Link to="/" className="underline decoration-charcoal/40 underline-offset-4 hover:text-walnut">Home</Link> <span aria-hidden="true">›</span> {title}</p><h1 className="mt-1 font-serif text-3xl sm:text-4xl">{title}</h1>{selectedCategory?.description && <p className="mt-2 max-w-2xl text-charcoal">{selectedCategory.description}</p>}</div>{subtotal < 999 && <p id="offers" className="rounded-xl border border-gold/60 bg-white px-4 py-3 text-sm text-charcoal"><span className="font-semibold">WELCOME10</span> · 10% off, up to ₹300 on orders of ₹999 or more.</p>}</div>
    </div>
    {selectedCategory?.banner?.url && <div className="h-40 overflow-hidden sm:h-56"><img className="h-full w-full object-cover" src={selectedCategory.banner.url} alt={selectedCategory.banner.alt || `${title} collection`} /></div>}
    <div className="grid gap-7 px-5 py-5 md:grid-cols-[210px_1fr] md:px-12">
      <aside className="hidden md:block"><p className="text-sm font-semibold uppercase tracking-[.15em]">Shop by collection</p><nav className="mt-4 grid gap-1" aria-label="Product collections"><Link className={!slug ? 'rounded-lg bg-mint/60 px-3 py-2 font-medium' : 'rounded-lg px-3 py-2 hover:bg-mint/40'} to="/shop">All pieces</Link>{state.categories.map((category) => <Link key={category._id} to={`/category/${category.slug}`} className={slug === category.slug ? 'rounded-lg bg-mint/60 px-3 py-2 font-medium' : category.parentName ? 'rounded-lg px-3 py-2 pl-6 hover:bg-mint/40' : 'rounded-lg px-3 py-2 hover:bg-mint/40'}>{category.parentName ? `↳ ${category.name}` : category.name}</Link>)}</nav></aside>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-charcoal">{state.products.length} {state.products.length === 1 ? 'piece' : 'pieces'}</p>
          <label className="flex min-h-11 items-center gap-2 whitespace-nowrap text-sm">Sort <select className="min-h-11 rounded-xl border border-charcoal/20 bg-white px-3 text-base" value={sort} onChange={(event) => updateParams({ sort: event.target.value })}><option value="newest">Newest</option><option value="price_asc">Price: low first</option><option value="price_desc">Price: high first</option><option value="popular">Most popular</option></select></label></div><div className="mt-6">{state.products.length > 0 && <RevealProductGrid products={state.products} />}</div>{!state.products.length && <PageState type="empty" message="No pieces match those filters." />}</div>
    </div>
  </section>;
}
