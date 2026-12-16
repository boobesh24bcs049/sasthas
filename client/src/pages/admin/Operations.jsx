import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PageState } from '../../components/common/PageState';
import { INR } from '../../config/constants';
import { ConfirmDialog } from '../../components/admin/ConfirmDialog';
import { admin } from '../../services/admin';
import { useAdminList, useAdminSearch } from '../../hooks/useAdminList';

const statuses = [['', 'All'], ['placed', 'Placed'], ['confirmed', 'Confirmed'], ['shipped', 'Shipped'], ['delivered', 'Delivered'], ['return_requested', 'Return requested'], ['returned', 'Returned'], ['cancelled', 'Cancelled']];
const transitions = { placed: ['cancelled'], confirmed: ['shipped', 'cancelled'], shipped: ['delivered'], delivered: [], return_requested: [], returned: [], cancelled: [] };

function Pager({ page, totalPages, onChange, busy }) {
  return totalPages > 1 && <div className="mt-4 flex flex-wrap items-center justify-between gap-2"><button disabled={busy || page <= 1} onClick={() => onChange(page - 1)} className="min-h-11 rounded-full border px-4 disabled:opacity-50">Previous</button><span>Page {page} of {totalPages}</span><button disabled={busy || page >= totalPages} onClick={() => onChange(page + 1)} className="min-h-11 rounded-full border px-4 disabled:opacity-50">Next</button></div>;
}

function RefreshError({ error, retry }) {
  if (!error) return null;
  return <p role="alert" className="mt-3 text-maroon">
    {error} <button type="button" onClick={retry} className="min-h-11 px-2 underline">Try again</button>
  </p>;
}

export function Orders() {
  const [statusFilter, setStatusFilter] = useState('');
  const { search, setSearch, debouncedSearch, page, setPage } = useAdminSearch();
  const [notice, setNotice] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [shippingOrder, setShippingOrder] = useState(null);
  const [carrier, setCarrier] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const inFlight = useRef(false);
  const query = new URLSearchParams({ page, limit: 20, ...(debouncedSearch ? { search: debouncedSearch } : {}), ...(statusFilter ? { status: statusFilter } : {}) });
  const { state, reload: load } = useAdminList(admin.orders, query.toString(), page, setPage);
  const updateStatus = async (id, status, shipment = {}) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setActionError('');
    try {
      const result = await admin.updateOrder(id, { status, ...shipment });
      setNotice(result.message);
      setConfirming(null);
      setShippingOrder(null);
      load();
    } catch (error) { setActionError(error.message); }
    finally { inFlight.current = false; setBusy(false); }
  };
  const chooseStatus = (order, status) => {
    setNotice(null);
    setActionError('');
    if (status === 'shipped') { setShippingOrder(order); setCarrier(''); setTrackingNumber(''); return; }
    setConfirming({ order, status });
  };
  const ship = (event) => {
    event.preventDefault();
    updateStatus(shippingOrder.id, 'shipped', { carrier: carrier.trim(), trackingNumber: trackingNumber.trim() });
  };
  if (state.error && !state.data) return <PageState type="error" message={state.error} retry={load} />;
  if (!state.data) return <PageState />;
  return <><h1 className="font-serif text-4xl">Orders</h1>
    <div className="mt-4 flex flex-wrap gap-2">{statuses.map(([value, label]) => <button key={value} onClick={() => { setPage(1); setStatusFilter(value); }} className={statusFilter === value ? 'min-h-11 rounded-full bg-gold px-4 font-medium' : 'min-h-11 rounded-full border border-charcoal/20 px-4'}>{label}</button>)}</div>
    <label className="mt-4 block max-w-md text-sm font-medium">Search order number or customer email<input className="field" maxLength={100} value={search} onChange={(event) => setSearch(event.target.value)} /></label>
    <RefreshError error={state.error} retry={load} />
    {notice && <p role="status" className="mt-3 rounded-xl bg-mint p-3">{notice}</p>}
    {!state.data.length ? <p className="mt-5 rounded-2xl border border-charcoal/10 bg-white p-5">{debouncedSearch || statusFilter ? 'No orders match these filters.' : 'No orders yet.'}</p> : <div aria-busy={state.loading} className={`mt-5 space-y-3 ${state.loading ? 'opacity-60' : ''}`}>{state.data.map((order) => <article key={order.id} className="rounded-3xl border border-charcoal/10 bg-white p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><Link to={`/admin/orders/${order.id}`} className="font-medium underline">{order.orderNumber}</Link><p className="text-sm text-charcoal">{new Date(order.createdAt).toLocaleDateString('en-IN')} · {order.user?.name} · {order.user?.email}</p><p className="mt-1">{INR.format(order.total)} · Payment: {order.paymentStatus}</p><p className="mt-2 flex gap-2 text-xs"><span className="rounded-full bg-sky px-3 py-1">{order.status.replaceAll('_', ' ')}</span><span className="rounded-full bg-mint px-3 py-1">{order.paymentStatus}</span></p></div><label className="text-sm">Status<select value={order.status} disabled={busy || state.loading} onChange={(event) => chooseStatus(order, event.target.value)} className="ml-2 min-h-11 rounded-xl border border-charcoal/20 p-2 text-base">{[order.status, ...(transitions[order.status] || []).filter((next) => next !== 'shipped' || order.paymentStatus === 'paid')].map((value) => <option key={value} value={value}>{value.replace('_', ' ')}</option>)}</select></label></div></article>)}</div>}
    <Pager page={page} totalPages={state.meta?.totalPages || 1} onChange={setPage} busy={state.loading} />
    {shippingOrder && <div className="fixed inset-0 z-50 grid place-items-center bg-charcoal/50 p-4"><form onSubmit={ship} className="w-full max-w-md rounded-3xl bg-white p-5"><h2 className="font-serif text-2xl">Ship {shippingOrder.orderNumber}</h2><label className="mt-4 block text-sm font-medium">Courier<input required minLength="2" value={carrier} onChange={(event) => setCarrier(event.target.value)} className="field" /></label><label className="mt-3 block text-sm font-medium">Tracking ID<input required minLength="2" value={trackingNumber} onChange={(event) => setTrackingNumber(event.target.value)} className="field" /></label>{actionError && <p role="alert" className="mt-3 text-maroon">{actionError}</p>}<div className="mt-5 flex justify-end gap-3"><button type="button" disabled={busy} onClick={() => setShippingOrder(null)} className="min-h-11 rounded-full border border-charcoal/20 px-4">Cancel</button><button disabled={busy} className="min-h-11 rounded-full bg-gold px-5">{busy ? 'Saving…' : 'Mark shipped'}</button></div></form></div>}
    {confirming && <ConfirmDialog
      title={confirming.status === 'cancelled' ? `Cancel ${confirming.order.orderNumber}?` : `Mark ${confirming.order.orderNumber} delivered?`}
      description={confirming.status === 'cancelled' && confirming.order.paymentStatus === 'paid' ? 'This cancels the order. Use the order details to request a refund.' : 'This updates the order status and records the change in its history.'}
      confirmLabel={confirming.status === 'cancelled' ? 'Cancel order' : 'Mark delivered'}
      busy={busy}
      error={actionError}
      onCancel={() => setConfirming(null)}
      onConfirm={() => updateStatus(confirming.order.id, confirming.status)}
    />}
  </>;
}

export function Customers() {
  const { search, setSearch, debouncedSearch, page, setPage } = useAdminSearch();
  const query = new URLSearchParams({ page, limit: 20, ...(debouncedSearch ? { search: debouncedSearch } : {}) });
  const { state, reload: load } = useAdminList(admin.customers, query.toString(), page, setPage);
  if (state.error && !state.data) return <PageState type="error" message={state.error} retry={load} />;
  if (!state.data) return <PageState />;
  return <><h1 className="font-serif text-4xl">Customers</h1><label className="mt-4 block max-w-md text-sm font-medium">Search name or email<input className="field" maxLength={100} value={search} onChange={(event) => setSearch(event.target.value)} /></label>
    <RefreshError error={state.error} retry={load} />
    {!state.data.length ? <p className="mt-5 rounded-2xl border border-charcoal/10 bg-white p-5">{debouncedSearch ? 'No customers match these filters.' : 'No customers yet.'}</p> : <div aria-busy={state.loading} className={state.loading ? 'opacity-60' : ''}><div className="mt-5 grid gap-3 md:hidden">{state.data.map((user) => <article key={user.id} className="rounded-2xl border border-charcoal/10 bg-white p-4"><h2 className="font-medium">{user.name}</h2><p>{user.email}</p><p className="mt-2 text-sm">Joined {new Date(user.createdAt).toLocaleDateString('en-IN')}</p><p className="mt-2">{user.stats.orderCount} orders · {INR.format(user.stats.totalSpend)}</p></article>)}</div><div className="mt-5 hidden overflow-x-auto rounded-3xl border border-charcoal/10 bg-white md:block"><table className="w-full text-left"><thead className="border-b border-charcoal/10 text-charcoal"><tr><th className="p-4">Name</th><th className="p-4">Email</th><th className="p-4">Joined</th><th className="p-4">Orders</th><th className="p-4">Total spent</th></tr></thead><tbody>{state.data.map((user) => <tr key={user.id} className="border-b border-charcoal/5"><td className="p-4">{user.name}</td><td className="p-4">{user.email}</td><td className="p-4">{new Date(user.createdAt).toLocaleDateString('en-IN')}</td><td className="p-4">{user.stats.orderCount}</td><td className="p-4">{INR.format(user.stats.totalSpend)}</td></tr>)}</tbody></table></div></div>}
    <Pager page={page} totalPages={state.meta?.totalPages || 1} onChange={setPage} busy={state.loading} />
  </>;
}

export function OrderDetail() {
  const { id } = useParams();
  return <OrderDetails key={id} id={id} />;
}

function OrderDetails({ id }) {
  const [state, setState] = useState({ loading: true });
  const [notice, setNotice] = useState('');
  const [pendingAction, setPendingAction] = useState(null);
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const inFlight = useRef(false);
  const load = () => setRevision((current) => current + 1);
  useEffect(() => {
    let current = true;
    setState((previous) => ({ ...previous, loading: true, error: null }));
    admin.order(id)
      .then((result) => { if (current) setState({ data: result.data, loading: false }); })
      .catch((error) => { if (current) setState((previous) => ({ ...previous, error: error.message, loading: false })); });
    return () => { current = false; };
  }, [id, revision]);

  const confirmAction = (action) => {
    setActionError('');
    setPendingAction(action);
  };
  const submitAction = async () => {
    if (!pendingAction || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setActionError('');
    setNotice('');
    try {
      const result = pendingAction === 'refund'
        ? await admin.refund(id)
        : await admin.decideReturn(id, { decision: pendingAction, note: pendingAction === 'approve' ? 'Return approved by admin' : 'Return rejected by admin' });
      setNotice(result.message);
      setPendingAction(null);
      load();
    } catch (error) {
      setActionError(error.message);
      load();
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  if (!state.data && state.error) return <PageState type="error" message={state.error} retry={load} />;
  if (!state.data) return <PageState label="Loading order…" />;
  const order = state.data;
  const refundStatus = order.refund?.status;
  const refundPending = ['requested', 'processing'].includes(refundStatus);
  const canRefund = order.paymentStatus === 'paid' && Boolean(order.razorpayPaymentId) && !refundPending && refundStatus !== 'succeeded';
  const canDecideReturn = order.status === 'return_requested';
  const address = order.shippingAddress;
  const history = [...(order.statusHistory || [])].reverse();
  const actionDetails = {
    approve: { title: 'Approve this return?', description: 'The order will be marked returned. A refund can be requested separately.', label: 'Approve return' },
    reject: { title: 'Reject this return?', description: 'The order will return to delivered status.', label: 'Reject return' },
    refund: { title: 'Initiate a refund?', description: `This requests a full refund of ${INR.format(order.total)} from the payment gateway.`, label: 'Initiate refund' },
  }[pendingAction];
  const actionAvailable = pendingAction === 'refund' ? canRefund : canDecideReturn;
  return <><Link to="/admin/orders" className="text-sm underline">← Orders</Link><h1 className="mt-3 font-serif text-4xl">{order.orderNumber}</h1>
    <p className="mt-2 capitalize">{order.status.replaceAll('_', ' ')}</p>
    <RefreshError error={state.error} retry={load} />
    {notice && <p role="status" className="mt-3 rounded-xl bg-sky p-3">{notice}</p>}
    <div className="mt-5 grid gap-5 lg:grid-cols-2">
      <section className="rounded-3xl border border-charcoal/10 bg-white p-5">
        <h2 className="font-serif text-2xl">Customer and shipping</h2>
        <p className="mt-3 break-words">{order.user?.name || address?.fullName || 'Customer'}</p>
        {order.user?.email && <p className="break-all text-charcoal/70">{order.user.email}</p>}
        {address?.line1 ? <address className="mt-4 not-italic">
          <p>{address.fullName}</p>
          <p>{[address.line1, address.line2].filter(Boolean).join(', ')}</p>
          <p>{[address.city, address.state, address.pincode].filter(Boolean).join(', ')}</p>
          {address.phone && <p>{address.phone}</p>}
        </address> : <p className="mt-4">Shipping address pending</p>}
        {order.shipment?.trackingNumber && <p className="mt-3 break-words">Shipment: {order.shipment.carrier} · {order.shipment.trackingNumber}</p>}
      </section>
      <section className="rounded-3xl border border-charcoal/10 bg-white p-5">
        <h2 className="font-serif text-2xl">Actions</h2>
        <p className="mt-3 text-charcoal/70">Payment: {order.paymentStatus}{refundStatus && refundStatus !== 'none' ? ` · Refund: ${refundStatus}` : ''}</p>
        {canDecideReturn && <>
          {order.returnReason && <p className="mt-3 break-words">Reason for return: {order.returnReason}</p>}
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" disabled={state.loading} onClick={() => confirmAction('approve')} className="min-h-11 rounded-full bg-gold px-4 disabled:opacity-50">Approve return</button>
            <button type="button" disabled={state.loading} onClick={() => confirmAction('reject')} className="min-h-11 rounded-full border border-charcoal/20 px-4 disabled:opacity-50">Reject return</button>
          </div>
        </>}
        {canRefund && <button type="button" disabled={state.loading} onClick={() => confirmAction('refund')} className="mt-4 min-h-11 rounded-full border border-maroon/30 px-4 text-maroon disabled:opacity-50">{refundStatus === 'failed' ? 'Retry refund' : 'Initiate refund'}</button>}
        {order.refund?.failureReason && <p className="mt-3 text-maroon">{order.refund.failureReason}</p>}
        {order.paymentStatus === 'paid' && !order.razorpayPaymentId && <p className="mt-3 text-charcoal/70">A gateway payment reference is required to refund this order.</p>}
        {refundPending && <button type="button" disabled={state.loading} onClick={load} className="mt-3 min-h-11 underline disabled:opacity-50">Refresh refund status</button>}
      </section>
    </div>
    <section className="mt-5 rounded-3xl border border-charcoal/10 bg-white p-5"><h2 className="font-serif text-2xl">Items</h2><ul className="mt-4 space-y-3">{order.items.map((item) => <li key={`${item.product}-${item.variantId}`} className="flex justify-between gap-4"><span>{item.name} · {item.size} / {item.color} × {item.qty}</span><span>{INR.format(item.price * item.qty)}</span></li>)}</ul><p className="mt-5 border-t border-charcoal/10 pt-4 text-right font-semibold">Total {INR.format(order.total)}</p></section>
    {history.length > 0 && <section className="mt-5 rounded-3xl border border-charcoal/10 bg-white p-5">
      <h2 className="font-serif text-2xl">Order history</h2>
      <ol className="mt-4 space-y-3">{history.map((entry, index) => <li key={entry.id || index}>
        <p className="font-medium capitalize">{entry.status.replaceAll('_', ' ')}</p>
        {entry.at && <time dateTime={entry.at} className="text-sm text-charcoal/70">{new Date(entry.at).toLocaleString('en-IN')}</time>}
        {entry.note && <p className="break-words">{entry.note}</p>}
      </li>)}</ol>
    </section>}
    {actionDetails && <ConfirmDialog title={actionDetails.title} description={actionDetails.description} confirmLabel={actionDetails.label} busy={busy} confirmDisabled={state.loading || !actionAvailable} error={actionError} onCancel={() => setPendingAction(null)} onConfirm={submitAction} />}
  </>;
}
