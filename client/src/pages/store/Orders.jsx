import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PageState } from '../../components/common/PageState';
import { DeliveryAddress, PurchaseItems, PurchasePanel, PurchaseTotals } from '../../components/store/PurchaseLayout';
import { BRAND_NAME, INR } from '../../config/constants';
import { storeApi } from '../../services/store';

const label = (value) => value?.replaceAll('_', ' ') || 'pending';
const date = (value) => new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
const action = 'inline-flex min-h-11 items-center justify-center rounded-full bg-gold px-5 font-medium disabled:opacity-60';

function RefundStatus({ order }) {
  const unavailable = order.statusHistory?.some((entry) => entry.note === 'Out of stock after payment');
  const message = {
    requested: 'Your refund has been requested.',
    processing: 'Your refund is being processed.',
    succeeded: 'Your payment was refunded.',
    failed: 'Your refund needs attention. Please contact us with your order number.',
  }[order.refund?.status];
  if (!message && !unavailable) return null;
  return <p role="status" className="rounded-xl bg-sky p-4">
    {unavailable && 'An item sold out after payment, so we cancelled your order. '}{message}
  </p>;
}

function Summary({ order }) {
  const items = order.items.map((line, index) => ({
    ...line, id: line._id || index, total: line.price * line.qty,
  }));
  return <PurchasePanel title="Order summary">
    <PurchaseItems items={items} />
    <PurchaseTotals subtotal={order.subtotal} discount={order.discount} couponCode={order.couponCode}
      shipping={order.shipping} total={order.total} />
  </PurchasePanel>;
}

function History({ orders }) {
  return <section className="mx-auto max-w-4xl px-4 py-8">
    <h1 className="mb-6 font-serif text-4xl">My orders</h1>
    {orders.length === 0 ? <div className="rounded-3xl bg-white p-6">
      <p>You have no orders yet.</p><Link className={action + ' mt-4'} to="/shop">Shop all</Link>
    </div> : <ul className="space-y-3">
      {orders.map((order) => <li key={order._id}>
        <Link to={'/orders/' + order._id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-charcoal/10 bg-white p-5 hover:border-gold">
          <div><p className="font-medium underline underline-offset-4">{order.orderNumber}</p>
            <p className="mt-1 text-sm">{date(order.createdAt)}</p></div>
          <div><p className="mb-2 font-semibold">{INR.format(order.total)}</p>
            <span className="rounded-full bg-mint/60 px-3 py-1 text-sm capitalize">{label(order.status)} · {label(order.paymentStatus)}</span>
          </div>
        </Link>
      </li>)}
    </ul>}
  </section>;
}

function OrderDetails({ order, reload, confirmation }) {
  const heading = useRef(null);
  useLayoutEffect(() => {
    if (!confirmation) return;
    window.scrollTo({ top: 0, behavior: 'instant' });
    heading.current?.focus({ preventScroll: true });
  }, [confirmation, order._id]);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const payable = order.status === 'placed' && ['pending', 'failed'].includes(order.paymentStatus);
  const cancelled = order.status === 'cancelled';
  const demo = order.paymentStatus === 'demo';
  const title = cancelled ? 'Your order was cancelled' : demo ? 'Payment successful'
    : order.paymentStatus === 'paid' ? 'Thank you for your order' : 'Order details';

  async function change(task) {
    if (busy) return;
    setBusy(true);
    setNotice('');
    try {
      await task();
      reload();
    } catch (reason) {
      setNotice(reason.message);
      setBusy(false);
    }
  }

  return <section className="mx-auto max-w-3xl space-y-5 px-4 py-8 [overflow-wrap:anywhere]">
    <header className={confirmation && demo ? 'rounded-3xl border border-gold/50 bg-mint/50 px-4 py-7 text-center' : undefined}>
      {confirmation && demo && !cancelled && (
        <svg viewBox="0 0 48 48" aria-hidden="true" className="mx-auto mb-3 size-14 rounded-full bg-charcoal text-white">
          <path d="m13 24 7 7 15-15" stroke="currentColor" fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      {confirmation ? <p className="text-sm uppercase tracking-widest">{BRAND_NAME}</p>
        : <Link to="/orders" className="inline-flex min-h-11 items-center underline">← My orders</Link>}
      <h1 ref={heading} tabIndex={confirmation ? -1 : undefined} className="font-serif text-3xl sm:text-4xl">{confirmation ? title : order.orderNumber}</h1>
      {confirmation && <p className="mt-2">{order.orderNumber}</p>}
      {demo ? <p className="mt-3"><span className="capitalize">{label(order.status)}</span> · Demo order. No money was charged.</p>
        : <p className="mt-3 capitalize">{label(order.status)} · Payment {label(order.paymentStatus)}</p>}
    </header>
    <RefundStatus order={order} />
    <Summary order={order} />
    {confirmation ? <div className="flex flex-wrap gap-3">
      <Link to={'/orders/' + order._id} className={action}>View order</Link>
      <Link to="/shop" className="inline-flex min-h-11 items-center rounded-full border border-charcoal/20 px-5">Continue shopping</Link>
    </div> : <>
      {payable && <Link to={'/payment/' + order._id} className={action}>Review and pay</Link>}
      <PurchasePanel title="Delivery">
        <div className="mt-3"><DeliveryAddress address={order.shippingAddress} /></div>
        {order.shipment?.trackingNumber && <p className="mt-3">{order.shipment.carrier} · {order.shipment.trackingNumber}</p>}
      </PurchasePanel>
      <PurchasePanel title="Updates">
        <ol className="mt-4 space-y-4">
          {order.statusHistory.map((entry, index) => <li key={entry._id || index}>
            <p className="font-medium capitalize">{label(entry.status)}</p>
            <time className="text-sm" dateTime={entry.at}>{date(entry.at)} IST</time>
            {entry.note && <p className="text-sm">{entry.note}</p>}
          </li>)}
        </ol>
      </PurchasePanel>
      {notice && <p role="alert" className="rounded-xl bg-maroon p-3 text-white">{notice}</p>}
      {['placed', 'confirmed'].includes(order.status) && (confirming ? <div>
        <p>Cancel this order?</p>
        <div className="mt-3 flex flex-wrap gap-3">
          <button className="rounded-full bg-maroon px-5 text-white" disabled={busy}
            onClick={() => change(() => storeApi.cancelOrder(order._id))}>Confirm cancellation</button>
          <button className="px-3 underline" disabled={busy} onClick={() => setConfirming(false)}>Keep order</button>
        </div>
      </div> : <button onClick={() => setConfirming(true)} className="rounded-full border border-maroon px-5">Cancel order</button>)}
      {order.status === 'delivered' && (order.canReturn ? <PurchasePanel title="Request a return">
        <p className="mt-2">Return by {date(order.returnUntil)} IST</p>
        <form onSubmit={(event) => {
          event.preventDefault();
          const reason = new FormData(event.currentTarget).get('reason');
          change(() => storeApi.requestReturn(order._id, { reason }));
        }}>
          <label className="mt-3 block">Reason<textarea name="reason" className="field min-h-24" minLength={2} maxLength={300} required /></label>
          <button disabled={busy} className={action + ' mt-3'}>Submit return request</button>
        </form>
      </PurchasePanel> : <p>The return window for this order has closed.</p>)}
    </>}
  </section>;
}

function OrderPage({ confirmation = false }) {
  const { id } = useParams();
  const [state, setState] = useState({});
  const [version, setVersion] = useState(0);
  const reload = () => { setState({}); setVersion((value) => value + 1); };
  useEffect(() => {
    let current = true;
    const request = id ? storeApi.order(id) : storeApi.orders();
    request.then(({ data }) => {
      if (current) setState({ id, data });
    }).catch((error) => {
      if (current) setState({ id, error: error.message });
    });
    return () => { current = false; };
  }, [id, version]);

  if (state.id === id && state.error) return <PageState type="error" retry={reload} message={state.error} />;
  if (state.id !== id || !state.data) return <PageState label="Loading orders…" />;
  return id ? <OrderDetails key={id} order={state.data} reload={reload} confirmation={confirmation} />
    : <History orders={state.data} />;
}

export function Orders() { return <OrderPage />; }
export function OrderSuccess() { return <OrderPage confirmation />; }
