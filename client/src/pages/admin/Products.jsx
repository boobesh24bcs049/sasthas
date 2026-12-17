import { Link } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { PageState } from '../../components/common/PageState';
import { ConfirmDialog } from '../../components/admin/ConfirmDialog';
import { RestockDialog } from '../../components/admin/RestockDialog';
import { hiddenCollections } from '../../components/admin/collectionVisibility';
import { StockBadge } from '../../components/admin/StockBadge';
import { imageUrl, INR } from '../../config/constants';
import { useAdminList, useAdminSearch } from '../../hooks/useAdminList';
import { admin } from '../../services/admin';

const PAGE_SIZE = 20;

export function Products() {
  const [collections, setCollections] = useState({});
  const [retry, setRetry] = useState(0);
  const categories = collections.data || [];
  const hidden = hiddenCollections(categories);
  const { search, setSearch, debouncedSearch, page, setPage } = useAdminSearch();
  const [category, setCategory] = useState('');
  const [active, setActiveFilter] = useState('');
  const [pending, setPending] = useState(null);
  const [restocking, setRestocking] = useState(null);
  const [action, setAction] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const actionInFlight = useRef(false);
  const params = new URLSearchParams({ page, limit: PAGE_SIZE, ...(debouncedSearch ? { search: debouncedSearch } : {}), ...(category ? { category } : {}), ...(active ? { active } : {}) });
  const { state, reload: load } = useAdminList(admin.products, params.toString(), page, setPage);
  const threshold = state.meta?.lowStockThreshold ?? 5;
  useEffect(() => {
    let current = true;
    setCollections({});
    admin.categories()
      .then(({ data }) => { if (current) setCollections({ data }); })
      .catch((error) => { if (current) setCollections({ error: error.message }); });
    return () => { current = false; };
  }, [retry]);
  const runAction = async (type, task) => {
    if (actionInFlight.current) return;
    actionInFlight.current = true;
    setAction(type);
    setFeedback(null);
    try { await task(); }
    finally { actionInFlight.current = false; setAction(null); }
  };
  const remove = async () => {
    await runAction('delete', async () => {
      try { await admin.deleteProduct(pending.id); setPending(null); setFeedback({ message: 'Product deleted.' }); load(); }
      catch (error) { setPending((item) => ({ ...item, error: error.message })); }
    });
  };
  const toggleActive = (item, isActive) => runAction('visibility', async () => {
    try {
      await admin.product(item.id, { isActive });
      setFeedback({ message: isActive ? 'Product activated.' : 'Product hidden from the store.' });
      load();
    } catch (error) { setFeedback({ message: error.message, error: true }); }
  });
  const savedRestock = () => { setRestocking(null); setFeedback({ message: 'Stock added.' }); load(); };
  const setFilter = (setter) => (value) => { setPage(1); setter(value); };
  const disabled = Boolean(action || state.loading || state.error);
  const actions = (item) => <div className="grid grid-cols-2 gap-2 whitespace-nowrap text-center text-sm md:w-44">
    <Link className="inline-flex min-h-11 items-center justify-center rounded-full border border-charcoal/20" to={`/admin/products/${item.id}/edit`}>Edit</Link>
    <button className="rounded-full border border-charcoal/20 disabled:opacity-50" disabled={disabled || !item.variants?.some((variant) => variant.isActive)} onClick={() => setRestocking(item)}>Restock</button>
    <button className="rounded-full border border-charcoal/20 disabled:opacity-50" disabled={disabled} onClick={() => toggleActive(item, !item.isActive)}>{item.isActive ? 'Hide' : 'Show'}</button>
    <button className="rounded-full border border-maroon text-maroon disabled:opacity-50" disabled={disabled} onClick={() => setPending({ id: item.id, name: item.name })}>Delete</button>
  </div>;
  const product = (item) => <div className="flex min-w-0 gap-3">
    {item.images?.[0]?.url && <img src={imageUrl(item.images[0].url)} loading="lazy" alt="" className="size-16 shrink-0 rounded-xl object-cover md:size-12" />}
    <div className="min-w-0">
      <h2 className="font-medium">{item.name}</h2>
      <p className="mt-1 text-sm text-charcoal/75">{item.category?.name}
        {item.isActive && hidden.has(item.category?.id) && <span className="block text-maroon">Hidden by collection</span>}
      </p>
    </div>
  </div>;
  const price = (item) => <span className="inline-flex flex-wrap gap-x-2 tabular-nums md:flex-col">
    <span className="whitespace-nowrap">{INR.format(item.salePrice ?? item.price)}</span>
    {item.salePrice != null && <del className="whitespace-nowrap text-charcoal/60">{INR.format(item.price)}</del>}
  </span>;
  const badges = (item) => <div className="flex flex-wrap items-center gap-2">
    <span className={`rounded-full px-3 py-1 text-sm ${item.isActive ? 'bg-mint' : 'bg-cream'}`}>{item.isActive ? 'Active' : 'Hidden'}</span>
    <StockBadge stock={item.totalStock} threshold={threshold} />
  </div>;

  if (state.error && !state.data) return <PageState type="error" message={state.error} retry={load} />;
  if (!state.data) return <PageState />;
  return <>
    <div className="mb-6 flex items-center justify-between gap-3"><div><p className="text-sm uppercase tracking-[.18em] text-walnut">Catalog</p><h1 className="font-serif text-4xl">Products</h1></div><Link to="/admin/products/new" className="min-h-11 rounded-full bg-gold px-5 py-3 font-medium">Add product</Link></div>
    {state.error && <p role="alert" className="mb-3 text-maroon">{state.error} <button type="button" onClick={load} className="min-h-11 px-2 underline">Try again</button></p>}
    {feedback && <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'mb-3 text-maroon' : 'mb-3'}>{feedback.message}</p>}
    {collections.error && <p role="alert" className="mb-3 text-maroon">Could not load collections. {collections.error} <button onClick={() => setRetry((value) => value + 1)} className="px-2 underline">Try again</button></p>}
    <div className="grid gap-3 rounded-2xl border border-charcoal/10 bg-white p-4 sm:grid-cols-3">
      <label className="text-sm font-medium">Search products<input className="field" maxLength={100} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name or description" /></label>
      <label className="text-sm font-medium">Collection<select disabled={!collections.data} className="field" value={category} onChange={(event) => setFilter(setCategory)(event.target.value)}><option value="">All collections</option>{categories.map((item) => <option key={item.id} value={item.slug}>{item.name}</option>)}</select></label>
      <label className="text-sm font-medium">Status<select className="field" value={active} onChange={(event) => setFilter(setActiveFilter)(event.target.value)}><option value="">All statuses</option><option value="true">Active</option><option value="false">Hidden</option></select></label>
    </div>
    <div aria-busy={state.loading} className={state.loading ? 'opacity-60' : ''}>
      {!state.data.length ? !state.error && <p role="status" className="mt-5 rounded-2xl border border-charcoal/10 bg-white p-5">
        {state.loading ? 'Loading products…' : category || active || debouncedSearch ? 'No products match these filters.' : 'No products yet.'}
      </p> : <>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 md:hidden">
          {state.data.map((item) => <article key={item.id} className="space-y-3 rounded-3xl border border-charcoal/10 bg-white p-4">
            {product(item)}
            <p className="text-sm">{price(item)} · {item.totalStock} in stock</p>
            {badges(item)}
            {actions(item)}
          </article>)}
        </div>
        <div className="mt-4 hidden rounded-3xl border border-charcoal/10 bg-white md:block">
          <table className="w-full text-left">
            <thead className="border-b border-charcoal/10 text-sm text-charcoal/80">
              <tr><th className="p-3">Product</th><th className="p-3">Price</th><th className="p-3">Stock and status</th><th className="p-3">Actions</th></tr>
            </thead>
            <tbody>{state.data.map((item) => <tr key={item.id} className="border-b border-charcoal/5">
              <td className="p-3">{product(item)}</td>
              <td className="w-24 p-3">{price(item)}</td>
              <td className="w-36 p-3 xl:w-52"><p className="mb-2 text-sm">{item.totalStock} in stock</p>{badges(item)}</td>
              <td className="w-48 p-3">{actions(item)}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {state.meta?.totalPages > 1 && <button disabled={state.loading || page <= 1} onClick={() => setPage(page - 1)} className="rounded-full border px-4 disabled:opacity-50">Previous</button>}
          <span>Page {page} of {state.meta?.totalPages || 1} · {state.meta?.total ?? state.data.length} {state.meta?.total === 1 ? 'product' : 'products'}</span>
          {state.meta?.totalPages > 1 && <button disabled={state.loading || page >= state.meta.totalPages} onClick={() => setPage(page + 1)} className="rounded-full border px-4 disabled:opacity-50">Next</button>}
        </div>
      </>}
    </div>
    {pending && <ConfirmDialog title={`Delete ${pending.name}?`} description="This can't be undone. If the product has orders, you'll be asked to hide it instead." error={pending.error} busy={action === 'delete'} onCancel={() => setPending(null)} onConfirm={remove} />}
    {restocking && <RestockDialog product={restocking} onCancel={() => setRestocking(null)} onSaved={savedRestock} />}
  </>;
}
