import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { PageState } from '../../components/common/PageState';
import { CatalogImage } from '../../components/store/CatalogMedia';
import { RevealProductGrid } from '../../components/store/RevealProductGrid';
import { useStoreRefresh } from '../../hooks/useStoreRefresh';
import { FeaturedOffer } from '../../components/store/FeaturedOffer';
import { storeApi } from '../../services/store';

const pageSize = 24;
const sorts = {
  newest: 'Newest',
  price_asc: 'Price low to high',
  price_desc: 'Price high to low',
};

export function Shop() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const [state, setState] = useState({});
  const [categoryData, setCategoryData] = useState({});
  const [revision, refresh] = useStoreRefresh();

  const search = params.get('search')?.trim().slice(0, 100) || '';
  const sort = Object.hasOwn(sorts, params.get('sort')) ? params.get('sort') : 'newest';
  const rawPage = Number(params.get('page'));
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 && rawPage <= 1_000_000 ? rawPage : 1;
  const query = new URLSearchParams({ limit: pageSize, page, sort });
  if (slug) query.set('category', slug);
  if (search) query.set('search', search);
  const queryKey = query.toString();

  useEffect(() => {
    let current = true;
    storeApi.categories()
      .then(({ data }) => { if (current) setCategoryData({ data }); })
      .catch(() => { if (current) setCategoryData({ error: true }); });
    return () => { current = false; };
  }, [revision]);

  useEffect(() => {
    let current = true;
    storeApi.products('?' + queryKey)
      .then(({ data, meta }) => {
        if (current) setState({ key: queryKey, products: data, meta });
      })
      .catch((error) => { if (current) setState({ key: queryKey, error: error.message }); });
    return () => { current = false; };
  }, [queryKey, revision]);

  const totalPages = state.meta?.totalPages || 1;
  const outOfRange = state.key === queryKey && !state.error && page > totalPages;
  const pending = state.key !== queryKey || outOfRange;
  const selectedCategory = slug && categoryData.data?.find((category) => category.slug === slug);
  const missingCategory = !pending && !state.error && categoryData.data && slug && !selectedCategory;
  const title = search ? 'Search results' : selectedCategory?.name || (slug ? 'Category' : 'Shop all');
  const total = state.meta?.total ?? state.products?.length ?? 0;

  function listingQuery({ searchTerm = search, pageNumber = 1, order = sort } = {}) {
    const next = new URLSearchParams();
    if (searchTerm) next.set('search', searchTerm);
    if (pageNumber > 1) next.set('page', pageNumber);
    if (order !== 'newest') next.set('sort', order);
    return next;
  }

  useEffect(() => {
    const invalidSort = params.has('sort') && !Object.hasOwn(sorts, params.get('sort'));
    if (!outOfRange && !invalidSort) return;
    const next = new URLSearchParams(params);
    if (invalidSort) next.delete('sort');
    if (outOfRange) {
      if (totalPages === 1) next.delete('page');
      else next.set('page', totalPages);
    }
    setParams(next, { replace: true, state: { preserveScroll: !outOfRange } });
  }, [outOfRange, totalPages, params, setParams]);

  return <section className="pb-12 [overflow-wrap:anywhere]">
    <header className="border-b border-charcoal/10 bg-[#f4eee4]">
      <div className={`grid items-center gap-2 px-4 pb-3 pt-1 sm:px-8 lg:px-12 ${selectedCategory?.banner?.url ? 'sm:grid-cols-[minmax(0,1fr)_10rem]' : ''}`}>
        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="flex min-h-11 flex-wrap items-center gap-x-2 text-charcoal">
            <Link to="/" className="inline-flex min-h-11 items-center underline underline-offset-4">Home</Link>
            <span aria-hidden="true">›</span>
            {slug ? <Link to="/shop" className="inline-flex min-h-11 items-center underline underline-offset-4">Shop all</Link> : <span aria-current="page">Shop all</span>}
            {selectedCategory && <><span aria-hidden="true">›</span><span aria-current="page">{selectedCategory.name}</span></>}
          </nav>
          <h1 className="break-words font-serif text-2xl leading-tight sm:text-3xl">{title}</h1>
          {search && <p className="mt-1 break-words text-sm text-charcoal/80">Results for “{search}”{selectedCategory ? ` in ${selectedCategory.name}` : ''}</p>}
          {!search && selectedCategory?.description && <p className="mt-1 max-w-2xl text-sm text-charcoal/80">{selectedCategory.description}</p>}
          <FeaturedOffer className="mt-2" />
        </div>
        {selectedCategory?.banner?.url && <div className="h-20 w-full overflow-hidden rounded-lg">
          <CatalogImage image={selectedCategory.banner} alt={selectedCategory.name} sizes="(min-width: 640px) 160px, 100vw" />
        </div>}
      </div>
    </header>

    <div className="px-4 pb-5 pt-3 sm:px-8 lg:px-12">
      {categoryData.error && <p role="alert" className="mb-2 text-sm text-maroon">
        Couldn’t load the category details. <button type="button" className="underline" onClick={() => { setCategoryData({}); refresh(); }}>Try again</button>
      </p>}
      <nav aria-label="Shop categories" className="mb-3 flex flex-wrap gap-2">
        {[{ slug: '', name: 'All categories' }, ...(categoryData.data || [])].map((category) => {
          const active = (slug || '') === category.slug;
          return <Link key={category.slug} to={{ pathname: category.slug ? '/category/' + category.slug : '/shop', search: listingQuery().toString() }}
            aria-current={active ? 'page' : undefined}
            className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium ${active ? 'border-maroon bg-maroon text-white' : 'border-charcoal/20 bg-white hover:border-maroon hover:text-maroon'}`}>
            {category.name}
          </Link>;
        })}
      </nav>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-charcoal/15 pb-3">
        <p className="mr-auto font-medium text-charcoal" role="status">
          {pending ? 'Finding products…' : state.error || missingCategory ? '' : `${total} ${total === 1 ? 'product' : 'products'}`}
        </p>
        <label className="flex min-w-0 items-center gap-2 font-medium">
          Sort by
          <select className="min-h-11 min-w-0 rounded-lg border border-charcoal/20 bg-white px-2"
            value={sort} onChange={(event) => setParams(listingQuery({ order: event.target.value }), { state: { preserveScroll: true } })}>
            {Object.entries(sorts).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </label>
        {search && <button type="button" onClick={() => setParams(listingQuery({ searchTerm: '' }))} className="min-h-11 rounded-full border border-charcoal/15 bg-white px-3 text-sm">
          Clear search <span aria-hidden="true">×</span>
        </button>}
      </div>

      <div className="mt-4" aria-busy={pending}>
        {pending ? <PageState variant="skeleton" /> : state.error ? (
          <PageState type="error" message={state.error} retry={refresh} />
        ) : missingCategory ? (
          <div className="rounded-xl border border-charcoal/15 bg-white p-5">
            <h2 className="font-serif text-2xl">This category is no longer available</h2>
            <Link to="/shop" className="mt-1 inline-flex min-h-11 items-center underline underline-offset-4">Browse all products</Link>
          </div>
        ) : !state.products.length ? (
          <div className="rounded-xl border border-charcoal/15 bg-white p-6 text-center">
            <h2 className="font-serif text-2xl">{search ? 'No matching products' : 'No products available yet'}</h2>
            {search && <p className="mt-2 text-charcoal/75">Try a different search.</p>}
            {(search || slug) && <Link to="/shop" className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-maroon px-4 text-sm font-semibold text-white">Browse all products</Link>}
          </div>
        ) : (
          <RevealProductGrid products={state.products} />
        )}
        {!pending && !state.error && !missingCategory && totalPages > 1 && <nav className="mt-8 flex flex-wrap items-center justify-center gap-3" aria-label="Product pages">
          <button type="button" disabled={page <= 1} onClick={() => setParams(listingQuery({ pageNumber: page - 1 }))} className="min-h-11 rounded-lg border border-charcoal/20 bg-white px-3 text-sm disabled:opacity-40">Previous</button>
          <span className="text-sm tabular-nums">Page {page} of {totalPages}</span>
          <button type="button" disabled={page >= totalPages} onClick={() => setParams(listingQuery({ pageNumber: page + 1 }))} className="min-h-11 rounded-lg border border-charcoal/20 bg-white px-3 text-sm disabled:opacity-40">Next</button>
        </nav>}
      </div>
    </div>
  </section>;
}
