import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PageState } from '../../components/common/PageState';
import { INR } from '../../config/constants';
import { ConfirmDialog } from '../../components/admin/ConfirmDialog';
import { admin } from '../../services/admin';

const statuses = [['', 'All'], ['placed', 'Placed'], ['confirmed', 'Confirmed'], ['shipped', 'Shipped'], ['delivered', 'Delivered'], ['return_requested', 'Return requested'], ['returned', 'Returned'], ['cancelled', 'Cancelled']];
const transitions = { placed: ['cancelled'], confirmed: ['shipped', 'cancelled'], shipped: ['delivered'], delivered: [], return_requested: [], returned: [], cancelled: [] };

function Pager({ page, totalPages, onChange }) {
  return totalPages > 1 && <div className="mt-4 flex items-center justify-between"><button disabled={page <= 1} onClick={() => onChange(page - 1)} className="min-h-11 rounded-full border px-4 disabled:opacity-50">Previous</button><span>Page {page} of {totalPages}</span><button disabled={page >= totalPages} onClick={() => onChange(page + 1)} className="min-h-11 rounded-full border px-4 disabled:opacity-50">Next</button></div>;
}

function useDebounced(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => { const timer = setTimeout(() => setDebounced(value.trim()), delay); return () => clearTimeout(timer); }, [value, delay]);
  return debounced;
}

export function Orders() {
  const [state, setState] = useState({ loading: true });
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounced(search);
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState('');
  const [shippingOrder, setShippingOrder] = useState(null);
  const [carrier, setCarrier] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [savingShipment, setSavingShipment] = useState(false);
  const requestId = useRef(0);
  const load = () => {
    const request = ++requestId.current;
    setState((current) => ({ ...current, loading: true, error: null }));
    const query = new URLSearchParams({ page, limit: 20, ...(debouncedSearch ? { search: debouncedSearch } : {}), ...(statusFilter ? { status: statusFilter } : {}) });
    admin.orders(`?${query}`).then((result) => { if (request === requestId.current) setState({ data: result.data, meta: result.meta, loading: false }); }).catch((error) => { if (request === requestId.current) setState((current) => ({ ...current, error: error.message, loading: false })); });
  };
  useEffect(load, [page, debouncedSearch, statusFilter]);
  const updateStatus = async (id, status, shipment = {}) => {
    try { await admin.updateOrder(id, { status, ...shipment }); setNotice('Order status updated.'); load(); return true; }
    catch (error) { setNotice(error.message); return false; }
  };
  const chooseStatus = (order, status) => {
    setNotice('');
    if (status === 'shipped') { setShippingOrder(order); setCarrier(''); setTrackingNumber(''); return; }
    updateStatus(order.id, status);
  };
  const ship = async (event) => {
    event.preventDefault(); setSavingShipment(true);
    try { if (await updateStatus(shippingOrder.id, 'shipped', { carrier, trackingNumber })) setShippingOrder(null); }
    finally { setSavingShipment(false); }
  };
  if (state.error && !state.data) return <PageState type="error" message={state.error} retry={load} />;
  if (!state.data) return <PageState />;
  return <><h1 className="font-serif text-4xl">Orders</h1>
    <div className="mt-4 flex flex-wrap gap-2">{statuses.map(([value, label]) => <button key={value} onClick={() => { setPage(1); setStatusFilter(value); }} className={statusFilter === value ? 'min-h-11 rounded-full bg-gold px-4 font-medium' : 'min-h-11 rounded-full border border-charcoal/20 px-4'}>{label}</button>)}</div>
    <label className="mt-4 block max-w-md text-sm font-medium">Search order number or customer email<input className="field" value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} /></label>
    {notice && <p role="status" className={`mt-3 ${notice.includes('updated') ? 'text-charcoal bg-mint' : 'text-maroon bg-maroon/10'} rounded-xl p-3`}>{notice}</p>}
    {!state.data.length ? <p className="mt-5 rounded-2xl border border-charcoal/10 bg-white p-5">{debouncedSearch || statusFilter ? 'No orders match these filters.' : 'No orders yet.'}</p> : <div aria-busy={state.loading} className={`mt-5 space-y-3 ${state.loading ? 'opacity-60' : ''}`}>{state.data.map((order) => <article key={order.id} className="rounded-3xl border border-charcoal/10 bg-white p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><Link to={`/admin/orders/${order.id}`} className="font-medium underline">{order.orderNumber}</Link><p className="text-sm text-charcoal">{new Date(order.createdAt).toLocaleDateString('en-IN')} · {order.user?.name} · {order.user?.email}</p><p className="mt-1">{INR.format(order.total)} · Payment: {order.paymentStatus}</p><p className="mt-2 flex gap-2 text-xs"><span className="rounded-full bg-sky px-3 py-1">{order.status.replaceAll('_', ' ')}</span><span className="rounded-full bg-mint px-3 py-1">{order.paymentStatus}</span></p></div><label className="text-sm">Status<select value={order.status} onChange={(event) => chooseStatus(order, event.target.value)} className="ml-2 min-h-11 rounded-xl border border-charcoal/20 p-2 text-base">{[order.status, ...(transitions[order.status] || [])].map((value) => <option key={value} value={value}>{value.replace('_', ' ')}</option>)}</select></label></div></article>)}</div>}
    <Pager page={page} totalPages={state.meta?.totalPages || 1} onChange={setPage} />
    {shippingOrder && <div className="fixed inset-0 z-50 grid place-items-center bg-charcoal/50 p-4"><form onSubmit={ship} className="w-full max-w-md rounded-3xl bg-white p-5"><h2 className="font-serif text-2xl">Ship {shippingOrder.orderNumber}</h2><label className="mt-4 block text-sm font-medium">Courier<input required minLength="2" value={carrier} onChange={(event) => setCarrier(event.target.value)} className="field" /></label><label className="mt-3 block text-sm font-medium">Tracking ID<input required minLength="2" value={trackingNumber} onChange={(event) => setTrackingNumber(event.target.value)} className="field" /></label><div className="mt-5 flex justify-end gap-3"><button type="button" onClick={() => setShippingOrder(null)} className="min-h-11 rounded-full border border-charcoal/20 px-4">Cancel</button><button disabled={savingShipment} className="min-h-11 rounded-full bg-gold px-5">{savingShipment ? 'Saving…' : 'Mark shipped'}</button></div></form></div>}
  </>;
}

export function Customers() {
  const [state, setState] = useState({ loading: true });
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounced(search);
  const [page, setPage] = useState(1);
  const requestId = useRef(0);
  const load = () => {
    const request = ++requestId.current;
    setState((current) => ({ ...current, loading: true, error: null }));
    const query = new URLSearchParams({ page, limit: 20, ...(debouncedSearch ? { search: debouncedSearch } : {}) });
    admin.customers(`?${query}`).then((result) => { if (request === requestId.current) setState({ data: result.data, meta: result.meta, loading: false }); }).catch((error) => { if (request === requestId.current) setState((current) => ({ ...current, error: error.message, loading: false })); });
  };
  useEffect(load, [page, debouncedSearch]);
  if (state.error && !state.data) return <PageState type="error" message={state.error} retry={load} />;
  if (!state.data) return <PageState />;
  return <><h1 className="font-serif text-4xl">Customers</h1><label className="mt-4 block max-w-md text-sm font-medium">Search name or email<input className="field" value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} /></label>
    {!state.data.length ? <p className="mt-5 rounded-2xl border border-charcoal/10 bg-white p-5">{debouncedSearch ? 'No customers match these filters.' : 'No customers yet.'}</p> : <div aria-busy={state.loading} className={state.loading ? 'opacity-60' : ''}><div className="mt-5 grid gap-3 md:hidden">{state.data.map((user) => <article key={user.id} className="rounded-2xl border border-charcoal/10 bg-white p-4"><h2 className="font-medium">{user.name}</h2><p>{user.email}</p><p className="mt-2 text-sm">Joined {new Date(user.createdAt).toLocaleDateString('en-IN')}</p><p className="mt-2">{user.stats.orderCount} orders · {INR.format(user.stats.totalSpend)}</p></article>)}</div><div className="mt-5 hidden overflow-x-auto rounded-3xl border border-charcoal/10 bg-white md:block"><table className="w-full text-left"><thead className="border-b border-charcoal/10 text-charcoal"><tr><th className="p-4">Name</th><th className="p-4">Email</th><th className="p-4">Joined</th><th className="p-4">Orders</th><th className="p-4">Total spent</th></tr></thead><tbody>{state.data.map((user) => <tr key={user.id} className="border-b border-charcoal/5"><td className="p-4">{user.name}</td><td className="p-4">{user.email}</td><td className="p-4">{new Date(user.createdAt).toLocaleDateString('en-IN')}</td><td className="p-4">{user.stats.orderCount}</td><td className="p-4">{INR.format(user.stats.totalSpend)}</td></tr>)}</tbody></table></div></div>}
    <Pager page={page} totalPages={state.meta?.totalPages || 1} onChange={setPage} />
  </>;
}

export function OrderDetail() {
  const { id } = useParams();
  const [state, setState] = useState({ loading: true });
  const [notice, setNotice] = useState('');
  const [pendingAction, setPendingAction] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = () => { setState({ loading: true }); admin.order(id).then((result) => setState({ data: result.data })).catch((error) => setState({ error: error.message })); };
  useEffect(load, [id]);
  const decide = async (decision) => {
    try { await admin.decideReturn(id, { decision, note: `Return ${decision === 'approve' ? 'approved' : 'rejected'} by admin` }); setNotice(`Return ${decision === 'approve' ? 'approved' : 'rejected'}.`); setPendingAction(null); load(); }
    catch (error) { setNotice(error.message); }
  };
  const refund = async () => {
    setBusy(true);
    try { await admin.refund(id); setNotice('Refund request submitted.'); setPendingAction(null); load(); }
    catch (error) { setNotice(error.message); setPendingAction(null); }
    finally { setBusy(false); }
  };
  if (state.loading) return <PageState />;
  if (state.error) return <PageState type="error" message={state.error} retry={load} />;
  const order = state.data;
  return <><Link to="/admin/orders" className="text-sm underline">← Orders</Link><h1 className="mt-3 font-serif text-4xl">{order.orderNumber}</h1>{notice && <p role="status" className="mt-3 rounded-xl bg-sky p-3">{notice}</p>}
    <div className="mt-5 grid gap-5 lg:grid-cols-2"><section className="rounded-3xl border border-charcoal/10 bg-white p-5"><h2 className="font-serif text-2xl">Customer</h2><p className="mt-3">{order.user?.name}</p><p className="text-charcoal/65">{order.user?.email}</p><p className="mt-4 text-sm">{order.shippingAddress?.line1 || 'Shipping address pending'}</p>{order.shipment?.trackingNumber && <p className="mt-3 text-sm">Shipment: {order.shipment.carrier} · {order.shipment.trackingNumber}</p>}</section><section className="rounded-3xl border border-charcoal/10 bg-white p-5"><h2 className="font-serif text-2xl">Actions</h2><p className="mt-3 text-sm text-charcoal/65">Payment: {order.paymentStatus}{order.refund?.status && order.refund.status !== 'none' ? ` · Refund: ${order.refund.status}` : ''}</p>{order.status === 'return_requested' && <div className="mt-4 flex gap-3"><button onClick={() => decide('approve')} className="min-h-11 rounded-full bg-gold px-4">Approve return</button><button onClick={() => setPendingAction('reject')} className="min-h-11 rounded-full border border-charcoal/20 px-4">Reject return</button></div>}<button disabled={['requested', 'processing', 'succeeded'].includes(order.refund?.status)} onClick={() => setPendingAction('refund')} className="mt-4 min-h-11 rounded-full border border-maroon/30 px-4 text-maroon disabled:opacity-50">{['requested', 'processing'].includes(order.refund?.status) ? 'Refund processing' : order.refund?.status === 'succeeded' ? 'Refund completed' : 'Initiate refund'}</button></section></div>
    <section className="mt-5 rounded-3xl border border-charcoal/10 bg-white p-5"><h2 className="font-serif text-2xl">Items</h2><ul className="mt-4 space-y-3">{order.items.map((item) => <li key={`${item.product}-${item.variantId}`} className="flex justify-between gap-4"><span>{item.name} · {item.size} / {item.color} × {item.qty}</span><span>{INR.format(item.price * item.qty)}</span></li>)}</ul><p className="mt-5 border-t border-charcoal/10 pt-4 text-right font-semibold">Total {INR.format(order.total)}</p></section>
    {pendingAction === 'reject' && <ConfirmDialog title="Reject this return?" description="The order will return to delivered status." confirmLabel="Reject return" onCancel={() => setPendingAction(null)} onConfirm={() => decide('reject')} />}
    {pendingAction === 'refund' && <ConfirmDialog title="Initiate a refund?" description="This will submit a refund request to the payment gateway." confirmLabel="Initiate refund" busy={busy} onCancel={() => setPendingAction(null)} onConfirm={refund} />}
  </>;
}
