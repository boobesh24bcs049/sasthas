import { useCallback, useEffect, useId, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { PageState } from '../../components/common/PageState';
import { CatalogImage } from '../../components/store/CatalogMedia';
import { RevealProductGrid } from '../../components/store/RevealProductGrid';
import { ShopDialog } from '../../components/store/ShopDialog';
import { useStoreRefresh } from '../../hooks/useStoreRefresh';
import { INR } from '../../config/constants';
import { storeApi } from '../../services/store';

const pageSize = 24;
const sorts = [
  ['newest', 'Newest'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
  ['popular', 'Most popular'],
];

function readPrice(value) {
  if (value == null || value.trim() === '') return '';
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? String(amount) : '';
}

function updateQuery(params, next) {
  const query = new URLSearchParams(params);
  if (!Object.hasOwn(next, 'page')) query.delete('page');
  for (const [key, value] of Object.entries(next)) {
    if (value == null || value === '' || value === false) query.delete(key);
    else query.set(key, value);
  }
  return query;
}

const emptyFilters = { category: '', color: '', minPrice: '', maxPrice: '', inStock: false };

function invalidPriceRange({ minPrice, maxPrice }) {
  const invalid = [minPrice, maxPrice].some((value) => value !== '' && readPrice(value) === '');
  return invalid || (minPrice !== '' && maxPrice !== '' && Number(minPrice) > Number(maxPrice));
}

function CategoryFilter({ categories, value, onChange }) {
  return <label className="block min-w-0 text-sm font-medium">
    Category
    <select className="field min-h-11 py-2 pl-3" value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">All categories</option>
      {value && !categories.some((category) => category.slug === value) && <option value={value}>Selected category</option>}
      {categories.map((category) => <option key={category.slug} value={category.slug}>{category.parentName ? `${category.parentName} / ` : ''}{category.name}</option>)}
    </select>
  </label>;
}

function ColorFilter({ colors, value, onChange }) {
  if (!colors.length && !value) return null;
  return <label className="block min-w-0 text-sm font-medium">
    Colour
    <select className="field min-h-11 py-2 pl-3" value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">All colours</option>
      {value && !colors.some((color) => color.toLowerCase() === value) && <option value={value}>{value}</option>}
      {colors.map((color) => <option key={color.toLowerCase()} value={color.toLowerCase()}>{color}</option>)}
    </select>
  </label>;
}

function PriceFields({ value, onChange, invalid, compact = false }) {
  const errorId = useId();
  return <div className="min-w-0">
    <fieldset>
      <legend className="text-sm font-medium">Price (₹)</legend>
      <div className="mt-1 grid grid-cols-2 gap-2">
        {[['minPrice', 'Min'], ['maxPrice', 'Max']].map(([key, label]) => <input
          key={key}
          className={`field m-0 min-h-11 min-w-0 px-2 py-2 ${compact ? 'w-[5.25rem]' : ''}`}
          aria-label={label === 'Min' ? 'Minimum price in rupees' : 'Maximum price in rupees'}
          placeholder={label}
          type="number"
          min="0"
          step="any"
          inputMode="decimal"
          value={value[key]}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : undefined}
          onChange={(event) => onChange(key, event.target.value)}
        />)}
      </div>
    </fieldset>
    {invalid && <p id={errorId} role="alert" className="mt-1 max-w-48 text-xs text-maroon">Use positive prices or zero, with the minimum no higher than the maximum.</p>}
  </div>;
}

function StockFilter({ checked, onChange }) {
  return <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
    <input className="size-4 accent-maroon" type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    In stock only
  </label>;
}

function DesktopPrices({ minPrice, maxPrice, onApply }) {
  const [draft, setDraft] = useState({ minPrice, maxPrice });
  const invalid = invalidPriceRange(draft);
  useEffect(() => setDraft({ minPrice, maxPrice }), [minPrice, maxPrice]);
  useEffect(() => {
    const minimum = readPrice(draft.minPrice);
    const maximum = readPrice(draft.maxPrice);
    if (invalid || (minimum === minPrice && maximum === maxPrice)) return;
    const timer = setTimeout(() => onApply({ minPrice: minimum, maxPrice: maximum }), 350);
    return () => clearTimeout(timer);
  }, [draft, invalid, minPrice, maxPrice, onApply]);
  return <PriceFields value={draft} invalid={invalid} compact onChange={(key, value) => setDraft((current) => ({ ...current, [key]: value }))} />;
}

// Colour options are scoped to the category and search, even before the sheet is applied.
function CategoryColors({ category, search, value, onChange }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    const query = new URLSearchParams({ facets: 'true', limit: '1' });
    if (category) query.set('category', category);
    if (search) query.set('search', search);
    storeApi.products('?' + query)
      .then(({ meta }) => { if (current) setResult({ colors: meta?.colors || [] }); })
      .catch(() => { if (current) setResult({ error: true }); });
    return () => { current = false; };
  }, [category, search, attempt]);

  if (!result) return <p role="status" className="text-sm">Loading colours…</p>;
  if (result.error) return <p role="alert" className="text-sm text-maroon">
    Couldn’t load colours. <button type="button" className="underline" onClick={() => { setResult(null); setAttempt(attempt + 1); }}>Try again</button>
  </p>;
  return <ColorFilter colors={result.colors} value={value} onChange={onChange} />;
}

function MobileFilters({ categories, colors, search, value, onApply }) {
  const [draft, setDraft] = useState(value);
  const invalid = invalidPriceRange(draft);
  const change = (key, data) => setDraft((current) => ({ ...current, [key]: data }));

  return <form onSubmit={(event) => { event.preventDefault(); if (!invalid) onApply(draft); }} className="space-y-4">
    <CategoryFilter categories={categories} value={draft.category} onChange={(category) => setDraft((current) => ({ ...current, category, color: '' }))} />
    {draft.category === value.category
      ? <ColorFilter colors={colors} value={draft.color} onChange={(color) => change('color', color)} />
      : <CategoryColors key={draft.category} category={draft.category} search={search} value={draft.color} onChange={(color) => change('color', color)} />}
    <PriceFields value={draft} onChange={change} invalid={invalid} />
    <StockFilter checked={draft.inStock} onChange={(stock) => change('inStock', stock)} />
    <div className="flex items-center gap-3 border-t border-charcoal/15 pt-3">
      <button type="submit" disabled={invalid} className="min-h-11 flex-1 rounded-lg bg-maroon px-4 text-sm font-semibold text-white hover:bg-charcoal disabled:opacity-50">Apply filters</button>
      <button type="button" onClick={() => setDraft(emptyFilters)} className="min-h-11 px-3 text-sm font-semibold underline underline-offset-4">Clear filters</button>
    </div>
  </form>;
}

export function Shop() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const offer = useOutletContext();
  const [state, setState] = useState({});
  const [categoryData, setCategoryData] = useState({});
  const [filterOpen, setFilterOpen] = useState(false);
  const [revision, refresh] = useStoreRefresh();
  const search = params.get('search')?.trim().slice(0, 100) || '';
  const sort = sorts.some(([key]) => key === params.get('sort')) ? params.get('sort') : 'newest';
  const rawPage = Number(params.get('page'));
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 && rawPage <= 1_000_000 ? rawPage : 1;
  const inStock = params.get('inStock') === 'true';
  const color = params.get('color')?.trim().toLowerCase().slice(0, 50) || '';
  const rawMin = readPrice(params.get('minPrice'));
  const rawMax = readPrice(params.get('maxPrice'));
  const validRange = rawMin === '' || rawMax === '' || Number(rawMin) <= Number(rawMax);
  const minPrice = validRange ? rawMin : '';
  const maxPrice = validRange ? rawMax : '';
  const query = new URLSearchParams({ limit: pageSize, page, sort, facets: 'true' });
  if (slug) query.set('category', slug);
  if (search) query.set('search', search);
  if (inStock) query.set('inStock', 'true');
  if (color) query.set('color', color);
  if (minPrice !== '') query.set('minPrice', minPrice);
  if (maxPrice !== '') query.set('maxPrice', maxPrice);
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
    storeApi.products(`?${queryKey}`)
      .then(({ data, meta }) => {
        if (current) setState({ key: queryKey, products: data, meta });
      })
      .catch((error) => { if (current) setState({ key: queryKey, error: error.message }); });
    return () => { current = false; };
  }, [queryKey, revision]);

  const updateParams = (next) => setParams((current) => updateQuery(current, next), {
    state: { preserveScroll: !Object.hasOwn(next, 'page') },
  });
  const updatePrices = useCallback((next) => setParams((current) => updateQuery(current, next), {
    replace: true,
    state: { preserveScroll: true },
  }), [setParams]);
  const categories = categoryData.data || [];
  const colors = state.meta?.colors || [];
  const totalPages = state.meta?.totalPages || 1;
  const outOfRange = state.key === queryKey && !state.error && page > totalPages;
  const pending = state.key !== queryKey || outOfRange;
  useEffect(() => {
    if (outOfRange) {
      setParams((current) => updateQuery(current, { page: totalPages === 1 ? null : totalPages }), { replace: true });
    }
  }, [outOfRange, totalPages, setParams]);
  const selectedCategory = categories.find((category) => category.slug === slug);
  const title = search ? 'Search results' : selectedCategory?.name || (slug ? 'Category' : 'Shop all');
  const total = state.meta?.total ?? state.products?.length ?? 0;
  const filters = { category: slug || '', color, minPrice, maxPrice, inStock };
  const filterKey = JSON.stringify(filters);
  const filterCount = Number(Boolean(filters.category)) + Number(Boolean(color)) + Number(minPrice !== '' || maxPrice !== '') + Number(inStock);

  function applyFilters(next) {
    const queryParams = updateQuery(params, {
      minPrice: readPrice(next.minPrice),
      maxPrice: readPrice(next.maxPrice),
      inStock: next.inStock ? 'true' : null,
      color: next.color,
    }).toString();
    setFilterOpen(false);
    navigate(`${next.category ? `/category/${next.category}` : '/shop'}${queryParams ? `?${queryParams}` : ''}`, {
      state: { preserveScroll: next.category === filters.category },
    });
  }

  const missingCategory = !pending && !state.error && categoryData.data && slug && !selectedCategory;

  return <section className="pb-12 [overflow-wrap:anywhere]">
    <header className="border-b border-charcoal/10 bg-[#f4eee4]">
      <div className={`grid items-center gap-2 px-4 pb-3 pt-1 sm:px-8 lg:px-12 ${selectedCategory?.banner?.url ? 'sm:grid-cols-[minmax(0,1fr)_10rem]' : ''}`}>
        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="flex min-h-11 flex-wrap items-center gap-x-2 text-sm text-charcoal/75">
            <Link to="/" className="inline-flex min-h-11 items-center underline underline-offset-4">Home</Link>
            <span aria-hidden="true">›</span>
            {slug ? <Link to="/shop" className="inline-flex min-h-11 items-center underline underline-offset-4">Shop</Link> : <span aria-current="page">Shop</span>}
            {selectedCategory && <><span aria-hidden="true">›</span><span aria-current="page">{selectedCategory.name}</span></>}
          </nav>
          <h1 className="break-words font-serif text-2xl leading-tight sm:text-3xl">{title}</h1>
          {search && <p className="mt-1 break-words text-sm text-charcoal/80">Results for “{search}”{selectedCategory ? ` in ${selectedCategory.name}` : ''}</p>}
          {!search && selectedCategory?.description && <p className="mt-1 max-w-2xl text-sm text-charcoal/80">{selectedCategory.description}</p>}
          {offer && <p id="offers" className="mt-2 scroll-mt-44 border-l-2 border-gold pl-3 text-sm text-charcoal">
            <strong>{offer.code}</strong> · {offer.type === 'percent' ? `${offer.value}% off` : `${INR.format(offer.value)} off`}
            {offer.type === 'percent' && offer.maxDiscount != null && `, up to ${INR.format(offer.maxDiscount)}`}
            {offer.minOrderAmount > 0 && ` on orders of ${INR.format(offer.minOrderAmount)} or more`}
          </p>}
        </div>
        {selectedCategory?.banner?.url && <div className="h-20 w-full overflow-hidden rounded-lg">
          <CatalogImage image={selectedCategory.banner} alt={selectedCategory.name} sizes="(min-width: 640px) 160px, 100vw" />
        </div>}
      </div>
    </header>

    <div className="px-4 pb-5 pt-3 sm:px-8 lg:px-12">
        {categoryData.error && <p role="alert" className="mb-2 text-sm text-maroon">
          Couldn’t load categories. <button type="button" className="underline" onClick={() => { setCategoryData({}); refresh(); }}>Try again</button>
        </p>}
        <div className="flex items-start justify-between gap-x-3 border-b border-charcoal/15 pb-2">
          <button type="button" onClick={() => setFilterOpen(true)} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-charcoal/20 bg-white px-3 text-sm font-semibold lg:hidden">
            <svg viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.5" className="size-4" aria-hidden="true"><path d="M4 7h16M4 17h16M8 4v6m8 4v6" strokeLinecap="round" /></svg>
            Filters{filterCount > 0 ? ` (${filterCount})` : ''}
          </button>
          <div className="hidden items-start gap-4 lg:flex" role="group" aria-label="Product filters">
            <div className="w-44 xl:w-56">
              <CategoryFilter categories={categories} value={filters.category} onChange={(category) => applyFilters({ ...filters, category, color: '' })} />
            </div>
            {(colors.length > 0 || color) && <div className="w-40 xl:w-48">
              <ColorFilter colors={colors} value={color} onChange={(value) => updateParams({ color: value })} />
            </div>}
            <DesktopPrices minPrice={minPrice} maxPrice={maxPrice} onApply={updatePrices} />
            <div className="pt-6"><StockFilter checked={inStock} onChange={(value) => updateParams({ inStock: value ? 'true' : null })} /></div>
          </div>
          <label className="ml-auto flex min-h-11 min-w-0 items-center gap-2 text-sm font-medium lg:block">
            <span className="sr-only sm:not-sr-only lg:block">Sort by</span>
            <select className="min-h-11 min-w-0 max-w-full rounded-xl border border-charcoal/20 bg-white px-2 text-base lg:mt-1" value={sort} onChange={(event) => updateParams({ sort: event.target.value })}>
              {sorts.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
        </div>

        {(filterCount > 0 || search) && <div className="mt-2 flex flex-wrap items-center gap-2" aria-label="Applied filters">
          {search && <button type="button" onClick={() => updateParams({ search: null })} className="min-h-11 rounded-full border border-charcoal/15 bg-white px-3 text-sm">Clear search <span aria-hidden="true">×</span></button>}
          {selectedCategory && <button type="button" onClick={() => applyFilters({ ...filters, category: '' })} aria-label={`Remove ${selectedCategory.name} filter`} className="min-h-11 rounded-full border border-charcoal/15 bg-white px-3 text-sm">{selectedCategory.name} <span aria-hidden="true">×</span></button>}
          {color && <button type="button" onClick={() => updateParams({ color: null })} aria-label="Remove colour filter" className="min-h-11 rounded-full border border-charcoal/15 bg-white px-3 text-sm">{colors.find((label) => label.toLowerCase() === color) || color} <span aria-hidden="true">×</span></button>}
          {inStock && <button type="button" onClick={() => updateParams({ inStock: null })} aria-label="Remove in stock filter" className="min-h-11 rounded-full border border-charcoal/15 bg-white px-3 text-sm">In stock <span aria-hidden="true">×</span></button>}
          {(minPrice !== '' || maxPrice !== '') && <button type="button" onClick={() => updateParams({ minPrice: null, maxPrice: null })} aria-label="Remove price filter" className="min-h-11 rounded-full border border-charcoal/15 bg-white px-3 text-sm">
            {minPrice !== '' && maxPrice !== '' ? `${INR.format(minPrice)}–${INR.format(maxPrice)}` : minPrice !== '' ? `From ${INR.format(minPrice)}` : `Up to ${INR.format(maxPrice)}`} <span aria-hidden="true">×</span>
          </button>}
        </div>}

        <div className="mt-3" aria-busy={pending}>
          <p className="mb-2 text-sm text-charcoal/75" role="status">{pending ? 'Finding products…' : state.error || missingCategory ? '' : `${total} ${total === 1 ? 'product' : 'products'}`}</p>
          {pending ? <PageState variant="skeleton" /> : state.error ? (
            <PageState type="error" message={state.error} retry={refresh} />
          ) : missingCategory ? (
            <div className="rounded-xl border border-charcoal/15 bg-white p-5">
              <h2 className="font-serif text-2xl">This category is no longer available</h2>
              <Link to="/shop" className="mt-1 inline-flex min-h-11 items-center underline underline-offset-4">Browse all categories</Link>
            </div>
          ) : !state.products.length ? (
            <div className="rounded-xl border border-charcoal/15 bg-white p-6 text-center">
              <h2 className="font-serif text-2xl">No matching products</h2>
              <p className="mt-2 text-charcoal/75">Try a different search or adjust your filters.</p>
              <Link to="/shop" className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-maroon px-4 text-sm font-semibold text-white">Browse all products</Link>
            </div>
          ) : (
            <RevealProductGrid products={state.products} color={color} inStock={inStock} />
          )}
          {!pending && !state.error && !missingCategory && (page > 1 || totalPages > 1) && <nav className="mt-8 flex flex-wrap items-center justify-center gap-3" aria-label="Product pages">
            <button type="button" disabled={page <= 1} onClick={() => updateParams({ page: Math.min(page - 1, totalPages) })} className="min-h-11 rounded-lg border border-charcoal/20 bg-white px-3 text-sm disabled:opacity-40">Previous</button>
            <span className="text-sm tabular-nums">Page {page} of {totalPages}</span>
            <button type="button" disabled={page >= totalPages} onClick={() => updateParams({ page: page + 1 })} className="min-h-11 rounded-lg border border-charcoal/20 bg-white px-3 text-sm disabled:opacity-40">Next</button>
          </nav>}
        </div>
    </div>
    {filterOpen && <ShopDialog title="Filter products" onClose={() => setFilterOpen(false)}>
      <MobileFilters key={filterKey} categories={categories} colors={colors} search={search} value={filters} onApply={applyFilters} />
    </ShopDialog>}
  </section>;
}
