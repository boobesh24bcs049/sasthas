import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PageState } from '../../components/common/PageState';
import { AdminDialog } from '../../components/admin/AdminDialog';
import { OrderStatus } from '../../components/admin/OrderStatus';
import { DeliveryAddress, PurchaseHistory, PurchaseItems, PurchasePanel, PurchaseTotals } from '../../components/store/PurchaseLayout';
import { INR } from '../../config/constants';
import { ORDER_STATUS_LABELS, orderStatusLabel } from '../../config/orderStatus';
import { ConfirmDialog } from '../../components/admin/ConfirmDialog';
import { admin } from '../../services/admin';
import { useAdminList, useAdminSearch } from '../../hooks/useAdminList';

const statuses = [['', 'All'], ...Object.entries(ORDER_STATUS_LABELS)];
const date = (value) => new Date(value).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });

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
  const query = new URLSearchParams({ page, limit: 20, ...(debouncedSearch ? { search: debouncedSearch } : {}), ...(statusFilter ? { status: statusFilter } : {}) });
  const { state, reload: load } = useAdminList(admin.orders, query.toString(), page, setPage);
  const onSaved = (message) => { setNotice(message); load(); };
  if (state.error && !state.data) return <PageState type="error" message={state.error} retry={load} />;
  if (!state.data) return <PageState />;
  return <><h1 className="font-serif text-4xl">Orders</h1>
    <div className="mt-4 min-w-0 rounded-2xl border border-charcoal/10 bg-white p-4">
      <label className="block max-w-md text-sm font-medium">Search by order number, name, phone or email
        <input className="field" type="search" maxLength={100} value={search} onChange={(event) => setSearch(event.target.value)} />
      </label>
      <div role="group" aria-label="Filter orders by status"
        className="-mx-1 mt-3 flex gap-2 overflow-x-auto overscroll-x-contain px-1 pt-1 pb-2 md:flex-wrap md:overflow-visible md:pb-1">
        {statuses.map(([value, label]) => <button key={value} aria-pressed={statusFilter === value}
          onClick={() => { setNotice(null); setPage(1); setStatusFilter(value); }}
          className={`min-h-11 shrink-0 whitespace-nowrap rounded-full border px-4 text-sm ${statusFilter === value
            ? 'border-gold bg-gold font-medium' : 'border-charcoal/20 hover:bg-cream'}`}>
          {label}
        </button>)}
      </div>
    </div>
    <RefreshError error={state.error} retry={load} />
    {notice && <p role="status" className="mt-3 rounded-xl bg-mint p-3">{notice}</p>}
    {!state.data.length ? <EmptyResults state={state} filtered={debouncedSearch || statusFilter} type="orders" /> :
      <div aria-busy={state.loading} className={`mt-5 space-y-3 ${state.loading ? 'opacity-60' : ''}`}>
        {state.data.map((order) => <article key={order.id} className="flex min-w-0 flex-wrap items-center justify-between gap-4 rounded-3xl border border-charcoal/10 bg-white p-4 sm:p-5">
          <div className="min-w-0">
            <Link to={`/admin/orders/${order.id}`} className="inline-flex min-h-11 items-center font-medium underline">{order.orderNumber}</Link>
            <p className="break-words text-sm text-charcoal/75">{[date(order.createdAt), order.user?.name, order.user?.phone || order.user?.email].filter(Boolean).join(' · ')}</p>
            <p className="mt-2 font-semibold tabular-nums">{INR.format(order.total)}</p>
            <p className="mt-2 flex flex-wrap gap-2 text-sm">
              <span className="rounded-full bg-sky px-3 py-1">{orderStatusLabel(order.status)}</span>
              <span className="rounded-full bg-mint px-3 py-1 capitalize">{order.paymentStatus === 'demo' ? 'Demo order' : `Payment ${order.paymentStatus}`}</span>
              {order.refund?.status && order.refund.status !== 'none' && <span className="rounded-full bg-peach px-3 py-1 capitalize">Refund {order.refund.status}</span>}
            </p>
          </div>
          <OrderStatus order={order} busy={state.loading || Boolean(state.error)} demoMode={state.meta?.demoMode} onSaved={onSaved} />
        </article>)}
      </div>}
    <Pager page={page} totalPages={state.meta?.totalPages || 1} onChange={setPage} busy={state.loading} />
  </>;
}

function EmptyResults({ state, filtered, type }) {
  if (state.error) return null;
  return <p role="status" className="mt-5 rounded-2xl border border-charcoal/10 bg-white p-5">
    {state.loading ? `Loading ${type}…` : filtered ? `No ${type} match these filters.` : `No ${type} yet.`}
  </p>;
}

function CustomerHistory({ user, onClose }) {
  const [state, setState] = useState({});
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let current = true;
    setState({});
    admin.customer(user.id)
      .then(({ data }) => { if (current) setState({ orders: data.orders }); })
      .catch((reason) => { if (current) setState({ error: reason.message }); });
    return () => { current = false; };
  }, [user.id, revision]);

  return <AdminDialog title={`Orders for ${user.name}`} onCancel={onClose}>
    <p className="mt-2 text-sm">{user.phone || user.email}</p>
    <RefreshError error={state.error} retry={() => setRevision((value) => value + 1)} />
    {!state.orders && !state.error && <p className="mt-4" role="status">Loading orders…</p>}
    {state.orders?.length === 0 && <p className="mt-4">No orders yet.</p>}
    <ul className="mt-3 divide-y divide-charcoal/10">
      {state.orders?.map((order) => <li key={order.id}>
        <Link to={`/admin/orders/${order.id}`} className="block py-3">
          <span className="font-medium underline">{order.orderNumber}</span>
          <span className="mt-1 block text-sm">{date(order.createdAt)} · {INR.format(order.total)} · {orderStatusLabel(order.status)} · <span className="capitalize">{order.paymentStatus}</span></span>
        </Link>
      </li>)}
    </ul>
    <button onClick={onClose} className="mt-4 rounded-full border border-charcoal/20 px-5">Close</button>
  </AdminDialog>;
}

export function Customers() {
  const [selected, setSelected] = useState(null);
  const { search, setSearch, debouncedSearch, page, setPage } = useAdminSearch();
  const query = new URLSearchParams({ page, limit: 20, ...(debouncedSearch ? { search: debouncedSearch } : {}) });
  const { state, reload: load } = useAdminList(admin.customers, query.toString(), page, setPage);
  if (state.error && !state.data) return <PageState type="error" message={state.error} retry={load} />;
  if (!state.data) return <PageState />;
  const historyButton = (user) => <button className="min-w-11 text-left underline" onClick={() => setSelected(user)} aria-haspopup="dialog">
    {user.stats.orderCount} {user.stats.orderCount === 1 ? 'order' : 'orders'}
  </button>;
  return <><h1 className="font-serif text-4xl">Customers</h1>
    <label className="mt-4 block max-w-md text-sm font-medium">Search by name, phone or email<input className="field" maxLength={100} value={search} onChange={(event) => setSearch(event.target.value)} /></label>
    <RefreshError error={state.error} retry={load} />
    {!state.data.length ? <EmptyResults state={state} filtered={debouncedSearch} type="customers" /> :
      <div aria-busy={state.loading} className={state.loading ? 'opacity-60' : ''}>
        <div className="mt-5 grid gap-3 md:hidden">
          {state.data.map((user) => <article key={user.id} className="rounded-3xl border border-charcoal/10 bg-white p-5">
            <h2 className="font-medium">{user.name}</h2>
            <p>{user.phone || user.email}</p>
            <p className="mt-2 text-sm">Joined {date(user.createdAt)}</p>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2">{historyButton(user)}<span>{INR.format(user.stats.totalSpend)} spent</span></div>
          </article>)}
        </div>
        <div className="mt-5 hidden rounded-3xl border border-charcoal/10 bg-white md:block">
          <table className="w-full text-left">
            <thead className="border-b border-charcoal/10 text-sm"><tr>
              <th className="p-4">Customer</th><th className="p-4">Joined</th><th className="p-4">Order history</th><th className="p-4">Total spent</th>
            </tr></thead>
            <tbody>{state.data.map((user) => <tr key={user.id} className="border-b border-charcoal/5">
              <td className="p-4"><p className="font-medium">{user.name}</p><p className="text-sm">{user.phone || user.email}</p></td>
              <td className="whitespace-nowrap p-4">{date(user.createdAt)}</td>
              <td className="whitespace-nowrap p-4">{historyButton(user)}</td>
              <td className="p-4">{INR.format(user.stats.totalSpend)}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </div>}
    <Pager page={page} totalPages={state.meta?.totalPages || 1} onChange={setPage} busy={state.loading} />
    {selected && <CustomerHistory user={selected} onClose={() => setSelected(null)} />}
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
  const [restockItems, setRestockItems] = useState(false);
  const [note, setNote] = useState('');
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
    setRestockItems(false);
    setNote('');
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
        : await admin.decideReturn(id, {
          decision: pendingAction,
          restockItems: pendingAction === 'approve' && restockItems,
          note: note.trim() || (pendingAction === 'approve' ? 'Return approved by admin' : 'Return rejected by admin'),
        });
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
  const canRefund = !order.demoMode && order.paymentStatus === 'paid' && Boolean(order.razorpayPaymentId) && !refundPending && refundStatus !== 'succeeded';
  const canDecideReturn = order.status === 'return_requested';
  const address = order.shippingAddress;
  const demo = order.paymentStatus === 'demo';
  const disabled = state.loading || Boolean(state.error);
  const actionDetails = {
    approve: { title: 'Approve this return?', description: canRefund ? 'The order will be marked returned. A refund can be requested separately.' : 'The order will be marked returned.', label: 'Approve return' },
    reject: { title: 'Reject this return?', description: 'The order will return to delivered status.', label: 'Reject return' },
    refund: { title: 'Initiate a refund?', description: `This requests a full refund of ${INR.format(order.total)} from the payment gateway.`, label: 'Initiate refund' },
  }[pendingAction];
  const actionAvailable = pendingAction === 'refund' ? canRefund : canDecideReturn;
  return <><Link to="/admin/orders" className="inline-flex min-h-11 items-center text-sm underline">← Orders</Link><h1 className="mt-3 font-serif text-4xl">{order.orderNumber}</h1>
    <p className="mt-2">{orderStatusLabel(order.status)}</p>
    <RefreshError error={state.error} retry={load} />
    {notice && <p role="status" className="mt-3 rounded-xl bg-sky p-3">{notice}</p>}
    <div className="mt-5 grid gap-5 lg:grid-cols-2">
      <section className="rounded-3xl border border-charcoal/10 bg-white p-5">
        <h2 className="font-serif text-2xl">Customer and shipping</h2>
        <p className="mt-3 break-words">{order.user?.name || address?.fullName || 'Customer'}</p>
        {order.user?.email && <p className="break-all text-charcoal/70">{order.user.email}</p>}
        {demo ? <p className="mt-4">{order.shipment?.trackingNumber ? 'This shipment is simulated.' : 'This demo order has no shipment.'}</p>
          : address?.line1 ? <div className="mt-4"><DeliveryAddress address={address} /></div>
            : <p className="mt-4">Shipping address pending</p>}
        {order.shipment?.trackingNumber && <p className="mt-3 break-words">{demo ? 'Simulated tracking' : 'Shipment'}: {order.shipment.carrier} · {order.shipment.trackingNumber}</p>}
      </section>
      <section className="rounded-3xl border border-charcoal/10 bg-white p-5">
        <h2 className="mb-3 font-serif text-2xl">Payment and status</h2>
        <OrderStatus order={order} busy={disabled} demoMode={order.demoMode} onSaved={(message) => { setNotice(message); load(); }} />
        {demo ? <p className="mt-3">Demo order. No money was charged.</p>
          : <p className="mt-3 text-charcoal/70">Payment: {order.paymentStatus}{refundStatus && refundStatus !== 'none' ? ` · Refund: ${refundStatus}` : ''}</p>}
        {canDecideReturn && <>
          {order.returnReason && <p className="mt-3 break-words">Reason for return: {order.returnReason}</p>}
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" disabled={disabled} onClick={() => confirmAction('approve')} className="min-h-11 rounded-full bg-gold px-4 disabled:opacity-50">Approve return</button>
            <button type="button" disabled={disabled} onClick={() => confirmAction('reject')} className="min-h-11 rounded-full border border-charcoal/20 px-4 disabled:opacity-50">Reject return</button>
          </div>
        </>}
        {canRefund && <button type="button" disabled={disabled} onClick={() => confirmAction('refund')} className="mt-4 min-h-11 rounded-full border border-maroon/30 px-4 text-maroon disabled:opacity-50">{refundStatus === 'failed' ? 'Retry refund' : 'Initiate refund'}</button>}
        {order.refund?.failureReason && <p className="mt-3 text-maroon">{order.refund.failureReason}</p>}
        {!order.demoMode && order.paymentStatus === 'paid' && !order.razorpayPaymentId && <p className="mt-3 text-charcoal/70">A gateway payment reference is required to refund this order.</p>}
        {refundPending && <button type="button" disabled={state.loading} onClick={load} className="mt-3 min-h-11 underline disabled:opacity-50">Refresh refund status</button>}
      </section>
    </div>
    <div className="mt-5">
      <PurchasePanel title="Order summary">
        <PurchaseItems items={order.items} />
        <PurchaseTotals subtotal={order.subtotal} discount={order.discount} couponCode={order.couponCode} shipping={order.shipping} total={order.total} />
      </PurchasePanel>
    </div>
    <div className="mt-5"><PurchaseHistory order={order} /></div>
    {actionDetails && <ConfirmDialog title={actionDetails.title} description={actionDetails.description} confirmLabel={actionDetails.label} busy={busy} confirmDisabled={disabled || !actionAvailable} error={actionError} onCancel={() => setPendingAction(null)} onConfirm={submitAction}>
      {pendingAction !== 'refund' && <label className="mt-3 block text-sm font-medium">Note for the customer (optional)
        <textarea className="field" disabled={busy} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
      </label>}
      {pendingAction === 'approve' && <label className="mt-2 flex min-h-11 items-center gap-2">
        <input type="checkbox" checked={restockItems} disabled={busy} onChange={(event) => setRestockItems(event.target.checked)} />
        Restock returned items
      </label>}
    </ConfirmDialog>}
  </>;
}
