import { Link } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { PageState } from '../../components/common/PageState';
import { ConfirmDialog } from '../../components/admin/ConfirmDialog';
import { RestockDialog } from '../../components/admin/RestockDialog';
import { StockBadge } from '../../components/admin/StockBadge';
import { INR } from '../../config/constants';
import { admin } from '../../services/admin';

const PAGE_SIZE = 20;

export function Products() {
  const [state, setState] = useState({ loading: true });
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('');
  const [active, setActiveFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState(null);
  const [restocking, setRestocking] = useState(null);
  const requestId = useRef(0);

  useEffect(() => { const timer = setTimeout(() => setDebouncedSearch(search.trim()), 350); return () => clearTimeout(timer); }, [search]);
  const load = () => {
    const request = ++requestId.current;
    setState((current) => ({ ...current, loading: true, error: null }));
    const params = new URLSearchParams({ page, limit: PAGE_SIZE, ...(debouncedSearch ? { search: debouncedSearch } : {}), ...(category ? { category } : {}), ...(active ? { active } : {}) });
    admin.products(`?${params}`)
      .then((products) => { if (request !== requestId.current) return; if (!products.data.length && page > 1) { setPage((current) => Math.max(1, current - 1)); return; } setState({ data: products.data, meta: products.meta, threshold: products.meta?.lowStockThreshold ?? 5, loading: false }); })
      .catch((error) => { if (request === requestId.current) setState((current) => ({ ...current, error: error.message, loading: false })); });
  };
  useEffect(() => { admin.categories().then((result) => setCategories(result.data)).catch(() => {}); }, []);
  useEffect(load, [page, debouncedSearch, category, active]);
  const remove = async () => {
    try { await admin.deleteProduct(pending.id); setPending(null); load(); }
    catch (error) { setPending((item) => ({ ...item, error: error.message })); }
  };
  const toggleActive = async (item, isActive) => { try { await admin.product(item.id, { isActive }); load(); } catch (error) { setState((current) => ({ ...current, error: error.message })); } };
  const savedRestock = async () => { setRestocking(null); load(); };
  const setFilter = (setter) => (value) => { setPage(1); setter(value); };
  if (state.error && !state.data) return <PageState type="error" message={state.error} retry={load} />;
  if (!state.data) return <PageState />;
  return <>
    <div className="mb-6 flex items-center justify-between gap-3"><div><p className="text-sm uppercase tracking-[.18em] text-walnut">Catalog</p><h1 className="font-serif text-4xl">Products</h1></div><Link to="/admin/products/new" className="min-h-11 rounded-full bg-gold px-5 py-3 font-medium">Add product</Link></div>
    {state.error && <p role="alert" className="mb-3 text-maroon">{state.error}</p>}
    <div className="grid gap-3 rounded-2xl border border-charcoal/10 bg-white p-4 sm:grid-cols-3">
      <label className="text-sm font-medium">Search products<input className="field" value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} placeholder="Name or description" /></label>
      <label className="text-sm font-medium">Category<select className="field" value={category} onChange={(event) => setFilter(setCategory)(event.target.value)}><option value="">All categories</option>{categories.map((item) => <option key={item.id} value={item.slug}>{item.name}</option>)}</select></label>
      <label className="text-sm font-medium">Status<select className="field" value={active} onChange={(event) => setFilter(setActiveFilter)(event.target.value)}><option value="">All statuses</option><option value="true">Active</option><option value="false">Hidden</option></select></label>
    </div>
    <div aria-busy={state.loading} className={state.loading ? 'opacity-60' : ''}>{!state.data.length ? <p className="mt-5 rounded-2xl border border-charcoal/10 bg-white p-5">No products match these filters.</p> : <>
      <div className="mt-4 grid gap-3 md:hidden">{state.data.map((item) => <article key={item.id} className="rounded-3xl border border-charcoal/10 bg-white p-4"><div className="flex justify-between gap-3"><div className="flex min-w-0 gap-3">{item.images?.[0]?.url && <img src={item.images[0].url} alt="" className="size-16 shrink-0 rounded-xl object-cover" />}<div><h2 className="font-medium">{item.name}</h2><p className="text-sm text-charcoal/70">{INR.format(item.salePrice || item.price)} · {item.totalStock} in stock</p></div></div><div className="grid justify-items-end gap-1"><span className={`rounded-full px-3 py-1 text-xs ${item.isActive ? 'bg-mint' : 'bg-cream'}`}>{item.isActive ? 'Active' : 'Hidden'}</span><StockBadge stock={item.totalStock} threshold={state.threshold} /></div></div><div className="mt-4 flex flex-wrap gap-2"><Link className="min-h-11 rounded-full border border-charcoal/20 px-4 py-2 text-sm" to={`/admin/products/${item.id}/edit`}>Edit</Link><button className="min-h-11 rounded-full border border-charcoal/20 px-4 text-sm" onClick={() => setRestocking(item)}>Restock</button><button className="min-h-11 rounded-full border border-charcoal/20 px-4 text-sm" onClick={() => toggleActive(item, !item.isActive)}>{item.isActive ? 'Hide' : 'Show'}</button><button className="min-h-11 rounded-full border border-maroon px-4 py-2 text-sm text-maroon" onClick={() => setPending({ id: item.id, name: item.name })}>Delete</button></div></article>)}</div>
      <div className="mt-4 hidden overflow-x-auto rounded-3xl border border-charcoal/10 bg-white md:block"><table className="w-full text-left"><thead className="border-b border-charcoal/10 text-sm text-charcoal/80"><tr><th className="p-4">Product</th><th className="p-4">Price</th><th className="p-4">Stock</th><th className="p-4">Status</th><th className="p-4">Actions</th></tr></thead><tbody>{state.data.map((item) => <tr key={item.id} className="border-b border-charcoal/5"><td className="p-4 font-medium"><div className="flex items-center gap-3">{item.images?.[0]?.url && <img src={item.images[0].url} alt="" className="size-12 rounded-lg object-cover" />}<span>{item.name}</span></div></td><td className="p-4">{item.salePrice ? <><del className="text-charcoal/60">{INR.format(item.price)}</del> <span>{INR.format(item.salePrice)}</span></> : INR.format(item.price)}</td><td className="p-4">{item.totalStock} <StockBadge stock={item.totalStock} threshold={state.threshold} /></td><td className="p-4"><span className={`rounded-full px-3 py-1 text-xs ${item.isActive ? 'bg-mint' : 'bg-cream'}`}>{item.isActive ? 'Active' : 'Hidden'}</span></td><td className="p-4"><div className="flex gap-3"><Link className="underline" to={`/admin/products/${item.id}/edit`}>Edit</Link><button className="underline" onClick={() => setRestocking(item)}>Restock</button><button className="underline" onClick={() => toggleActive(item, !item.isActive)}>{item.isActive ? 'Hide' : 'Show'}</button><button className="text-maroon underline" onClick={() => setPending({ id: item.id, name: item.name })}>Delete</button></div></td></tr>)}</tbody></table></div>
      <div className="mt-4 flex items-center justify-between gap-3"><button disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="min-h-11 rounded-full border px-4 disabled:opacity-50">Previous</button><span>Page {page} of {state.meta?.totalPages || 1} · {state.meta?.total || state.data.length} products</span><button disabled={page >= (state.meta?.totalPages || 1)} onClick={() => setPage((current) => current + 1)} className="min-h-11 rounded-full border px-4 disabled:opacity-50">Next</button></div>
    </>}</div>
    {pending && <ConfirmDialog title={`Delete ${pending.name}?`} description="This can't be undone. If the product has orders, you'll be asked to hide it instead." error={pending.error} onCancel={() => setPending(null)} onConfirm={remove} />}
    {restocking && <RestockDialog product={restocking} onCancel={() => setRestocking(null)} onSaved={savedRestock} />}
  </>;
}
