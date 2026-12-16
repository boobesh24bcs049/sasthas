import { Link } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { PageState } from '../../components/common/PageState';
import { ConfirmDialog } from '../../components/admin/ConfirmDialog';
import { RestockDialog } from '../../components/admin/RestockDialog';
import { StockBadge } from '../../components/admin/StockBadge';
import { imageUrl, INR } from '../../config/constants';
import { useAdminList, useAdminSearch } from '../../hooks/useAdminList';
import { admin } from '../../services/admin';

const PAGE_SIZE = 20;

export function Products() {
  const [categories, setCategories] = useState([]);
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
  useEffect(() => { admin.categories().then((result) => setCategories(result.data)).catch(() => {}); }, []);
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
      setFeedback({ message: isActive ? 'Product is visible in the store.' : 'Product hidden from the store.' });
      load();
    } catch (error) { setFeedback({ message: error.message, error: true }); }
  });
  const savedRestock = () => { setRestocking(null); setFeedback({ message: 'Stock added.' }); load(); };
  const setFilter = (setter) => (value) => { setPage(1); setter(value); };
  if (state.error && !state.data) return <PageState type="error" message={state.error} retry={load} />;
  if (!state.data) return <PageState />;
  return <>
    <div className="mb-6 flex items-center justify-between gap-3"><div><p className="text-sm uppercase tracking-[.18em] text-walnut">Catalog</p><h1 className="font-serif text-4xl">Products</h1></div><Link to="/admin/products/new" className="min-h-11 rounded-full bg-gold px-5 py-3 font-medium">Add product</Link></div>
    {state.error && <p role="alert" className="mb-3 text-maroon">{state.error} <button type="button" onClick={load} className="min-h-11 px-2 underline">Try again</button></p>}
    {feedback && <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'mb-3 text-maroon' : 'mb-3'}>{feedback.message}</p>}
    <div className="grid gap-3 rounded-2xl border border-charcoal/10 bg-white p-4 sm:grid-cols-3">
      <label className="text-sm font-medium">Search products<input className="field" maxLength={100} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name or description" /></label>
      <label className="text-sm font-medium">Category<select className="field" value={category} onChange={(event) => setFilter(setCategory)(event.target.value)}><option value="">All categories</option>{categories.map((item) => <option key={item.id} value={item.slug}>{item.name}</option>)}</select></label>
      <label className="text-sm font-medium">Status<select className="field" value={active} onChange={(event) => setFilter(setActiveFilter)(event.target.value)}><option value="">All statuses</option><option value="true">Active</option><option value="false">Hidden</option></select></label>
    </div>
    <div aria-busy={state.loading} className={state.loading ? 'opacity-60' : ''}>{!state.data.length ? <p className="mt-5 rounded-2xl border border-charcoal/10 bg-white p-5">No products match these filters.</p> : <>
      <div className="mt-4 grid gap-3 md:hidden">{state.data.map((item) => <article key={item.id} className="rounded-3xl border border-charcoal/10 bg-white p-4"><div className="flex flex-wrap justify-between gap-3"><div className="flex min-w-0 gap-3">{item.images?.[0]?.url && <img src={imageUrl(item.images[0].url)} alt="" className="size-16 shrink-0 rounded-xl object-cover" />}<div className="min-w-0"><h2 className="font-medium">{item.name}</h2><p className="text-sm text-charcoal/70">{INR.format(item.salePrice || item.price)} · {item.totalStock} in stock</p></div></div><div className="grid shrink-0 content-start justify-items-end gap-1"><span className={`rounded-full px-3 py-1 text-xs ${item.isActive ? 'bg-mint' : 'bg-cream'}`}>{item.isActive ? 'Active' : 'Hidden'}</span><StockBadge stock={item.totalStock} threshold={threshold} /></div></div><div className="mt-4 flex flex-wrap gap-2"><Link className="min-h-11 rounded-full border border-charcoal/20 px-4 py-2 text-sm" to={`/admin/products/${item.id}/edit`}>Edit</Link><button className="min-h-11 rounded-full border border-charcoal/20 px-4 text-sm" disabled={Boolean(action) || state.loading || !item.variants?.some((variant) => variant.isActive)} onClick={() => setRestocking(item)}>Restock</button><button className="min-h-11 rounded-full border border-charcoal/20 px-4 text-sm" disabled={Boolean(action) || state.loading} onClick={() => toggleActive(item, !item.isActive)}>{item.isActive ? 'Hide' : 'Show'}</button><button className="min-h-11 rounded-full border border-maroon px-4 py-2 text-sm text-maroon" disabled={Boolean(action) || state.loading} onClick={() => setPending({ id: item.id, name: item.name })}>Delete</button></div></article>)}</div>
      <div className="mt-4 hidden overflow-x-auto rounded-3xl border border-charcoal/10 bg-white md:block"><table className="w-full text-left"><thead className="border-b border-charcoal/10 text-sm text-charcoal/80"><tr><th className="p-4">Product</th><th className="p-4">Price</th><th className="p-4">Stock</th><th className="p-4">Status</th><th className="p-4">Actions</th></tr></thead><tbody>{state.data.map((item) => <tr key={item.id} className="border-b border-charcoal/5"><td className="p-4 font-medium"><div className="flex items-center gap-3">{item.images?.[0]?.url && <img src={imageUrl(item.images[0].url)} alt="" className="size-12 rounded-lg object-cover" />}<span>{item.name}</span></div></td><td className="p-4">{item.salePrice ? <><del className="text-charcoal/60">{INR.format(item.price)}</del> <span>{INR.format(item.salePrice)}</span></> : INR.format(item.price)}</td><td className="p-4">{item.totalStock} <StockBadge stock={item.totalStock} threshold={threshold} /></td><td className="p-4"><span className={`rounded-full px-3 py-1 text-xs ${item.isActive ? 'bg-mint' : 'bg-cream'}`}>{item.isActive ? 'Active' : 'Hidden'}</span></td><td className="p-4"><div className="flex gap-3"><Link className="underline" to={`/admin/products/${item.id}/edit`}>Edit</Link><button className="underline" disabled={Boolean(action) || state.loading || !item.variants?.some((variant) => variant.isActive)} onClick={() => setRestocking(item)}>Restock</button><button className="underline" disabled={Boolean(action) || state.loading} onClick={() => toggleActive(item, !item.isActive)}>{item.isActive ? 'Hide' : 'Show'}</button><button className="text-maroon underline" disabled={Boolean(action) || state.loading} onClick={() => setPending({ id: item.id, name: item.name })}>Delete</button></div></td></tr>)}</tbody></table></div>
      <div className="mt-4 flex items-center justify-between gap-3"><button disabled={state.loading || page <= 1} onClick={() => setPage(page - 1)} className="min-h-11 rounded-full border px-4 disabled:opacity-50">Previous</button><span>Page {page} of {state.meta?.totalPages || 1} · {state.meta?.total || state.data.length} products</span><button disabled={state.loading || page >= (state.meta?.totalPages || 1)} onClick={() => setPage(page + 1)} className="min-h-11 rounded-full border px-4 disabled:opacity-50">Next</button></div>
    </>}</div>
    {pending && <ConfirmDialog title={`Delete ${pending.name}?`} description="This can't be undone. If the product has orders, you'll be asked to hide it instead." error={pending.error} busy={action === 'delete'} onCancel={() => setPending(null)} onConfirm={remove} />}
    {restocking && <RestockDialog product={restocking} onCancel={() => setRestocking(null)} onSaved={savedRestock} />}
  </>;
}
