import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PageState } from '../../components/common/PageState';
import { DeliveryAddress, PurchaseItems, PurchasePanel, PurchasePhoto, PurchaseTotals } from '../../components/store/PurchaseLayout';
import { DeliveryTimeline } from '../../components/store/DeliveryTimeline';
import { DemoNotice } from '../../components/store/DemoNotice';
import { StoreIcon } from '../../components/store/StoreIcon';
import { BRAND_NAME, checkoutKey, INR } from '../../config/constants';
import { orderStatusLabel } from '../../config/orderStatus';
import { storeApi } from '../../services/store';
import { useStoreRefresh } from '../../hooks/useStoreRefresh';
import { useAuth } from '../../store/auth';

const label = (value) => value?.replaceAll('_', ' ') || 'pending';
const date = (value) => new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
const action = 'inline-flex min-h-11 items-center justify-center rounded-full bg-gold px-5 font-medium disabled:opacity-60';
const paymentLabel = { pending: 'Awaiting payment', failed: 'Payment failed', paid: 'Paid', refunded: 'Refunded', demo: 'Demo' };
const paymentMethods = new Map([
  ['upi', 'UPI'], ['card', 'Card'], ['netbanking', 'Net banking'], ['wallet', 'Wallet'],
  ['emi', 'EMI'], ['cardless_emi', 'Cardless EMI'], ['paylater', 'Pay Later'],
]);

function RefundStatus({ order }) {
  const unavailable = order.statusHistory?.some((entry) => entry.note === 'Out of stock after payment');
  const message = {
    requested: 'Your refund has been requested.',
    processing: 'Your refund is being processed.',
    succeeded: 'Your payment was refunded.',
    failed: 'Your refund needs attention. Please contact us with your order number.',
  }[order.refund?.status];
  if (order.status === 'cancelled' && order.paymentStatus === 'paid' && !message) {
    return <p role="status" className="rounded-xl bg-sky p-4">
      A refund hasn’t been requested yet. <Link to="/contact" className="font-medium underline">Contact us</Link> with your order number.
    </p>;
  }
  if (!message && !unavailable) return null;
  return <p role="status" className="rounded-xl bg-sky p-4">
    {unavailable && 'An item sold out after payment, so we cancelled your order. '}{message}
  </p>;
}

function Summary({ order }) {
  return <PurchasePanel title="Order summary">
    <PurchaseItems items={order.items} />
    <PurchaseTotals subtotal={order.subtotal} discount={order.discount} couponCode={order.couponCode}
      shipping={order.shipping} total={order.total} />
  </PurchasePanel>;
}

function History({ orders }) {
  return <section className="mx-auto max-w-4xl px-4 py-8 [overflow-wrap:anywhere]">
    <h1 className="mb-6 font-serif text-4xl">My orders</h1>
    {orders.length === 0 ? <div className="rounded-3xl bg-white p-6">
      <p>You have no orders yet.</p><Link className={action + ' mt-4'} to="/shop">Shop all</Link>
    </div> : <ul className="space-y-3">
      {orders.map((order) => {
        const [first] = order.items || [];
        return <li key={order._id}>
        <Link to={'/orders/' + order._id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-charcoal/10 bg-white p-5 hover:border-gold">
          <div className="flex min-w-0 items-center gap-3">
            {first?.image && <PurchasePhoto src={first.image} className="w-12" />}
            <div className="min-w-0">
              <p className="font-mono font-medium underline underline-offset-4">{order.orderNumber}</p>
              {first?.name && <p className="mt-1">{first.name}{order.items.length > 1 && ` + ${order.items.length - 1} more`}</p>}
              <p className="mt-1 text-sm">{date(order.createdAt)}</p>
            </div>
          </div>
          <div><p className="mb-2 font-semibold">{INR.format(order.total)}</p>
            <span className={'inline-block rounded-full px-3 py-1 text-sm ' +
              (order.status === 'cancelled' || order.paymentStatus === 'failed' ? 'bg-blush/50 text-maroon'
                : order.paymentStatus === 'pending' ? 'bg-sky' : 'bg-mint/60')}>
              {orderStatusLabel(order.status)} · {paymentLabel[order.paymentStatus] || label(order.paymentStatus)}
            </span>
          </div>
        </Link>
      </li>;
      })}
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
  const method = paymentMethods.get(order.razorpayPaymentMethod) || 'Online payment';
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
      <h1 ref={heading} tabIndex={confirmation ? -1 : undefined} className={confirmation ? 'font-serif text-3xl sm:text-4xl' : 'font-mono text-2xl sm:text-3xl'}>{confirmation ? title : order.orderNumber}</h1>
      {confirmation && <p className="mt-2 font-mono">{order.orderNumber}</p>}
      <p className="mt-3">{orderStatusLabel(order.status)} · {paymentLabel[order.paymentStatus] || label(order.paymentStatus)}</p>
      {demo && <DemoNotice className="mt-3" />}
    </header>
    <RefundStatus order={order} />
    {confirmation ? <Summary order={order} /> : <DeliveryTimeline order={order} />}
    {!demo && order.shippingAddress && <PurchasePanel title="Delivery address">
      <div className="mt-3"><DeliveryAddress address={order.shippingAddress} /></div>
      {order.shipment?.trackingNumber && <p className="mt-3">{order.shipment.carrier} · {order.shipment.trackingNumber}</p>}
    </PurchasePanel>}
    {!confirmation && <Summary order={order} />}
    {!demo && <PurchasePanel title="Payment method">
      <p className="mt-3">{method} via Razorpay</p>
      <p className="mt-1 font-medium">{paymentLabel[order.paymentStatus] || label(order.paymentStatus)}</p>
    </PurchasePanel>}
    {confirmation ? <div className="flex flex-wrap gap-3">
      <Link to={'/orders/' + order._id} className={action}>View order</Link>
      <Link to="/shop" className="inline-flex min-h-11 items-center rounded-full border border-charcoal/20 px-5">Continue shopping</Link>
    </div> : <>
      {payable && (checkoutKey(order.checkoutKey)
        ? <Link to={'/payment/' + order._id} className={action}>Review and pay</Link>
        : <p role="status" className="rounded-xl bg-sky p-4">Online payment is currently unavailable.</p>)}
      {notice && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-maroon/10 px-4 py-2 text-maroon">
        <p>{notice}</p>
        <button type="button" className="px-2 font-medium underline" onClick={reload}>Refresh order</button>
      </div>}
      {['placed', 'confirmed'].includes(order.status) && (confirming ? <div>
        <p>Cancel this order?</p>
        {order.paymentStatus === 'paid' && order.refund?.status === 'none' &&
          <p className="mt-2 text-sm">Cancelling your order won’t start a refund automatically. Contact us to request one.</p>}
        <div className="mt-3 flex flex-wrap gap-3">
          <button className="rounded-full bg-maroon px-5 text-white" disabled={busy}
            onClick={() => change(() => storeApi.cancelOrder(order._id))}>Confirm cancellation</button>
          <button className="px-3 underline" disabled={busy} onClick={() => setConfirming(false)}>Keep order</button>
        </div>
      </div> : <button onClick={() => setConfirming(true)} className="rounded-full border border-maroon px-5">Cancel order</button>)}
      {!demo && order.status === 'delivered' && (order.canReturn ? <PurchasePanel title="Request a return">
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
      <Link to="/contact" className="flex min-h-12 items-center gap-3 rounded-2xl border border-charcoal/10 bg-white px-4 py-3 font-medium hover:border-gold sm:px-6">
        <StoreIcon name="chat" className="size-5 shrink-0 text-walnut" />
        Need help with this order?
        <StoreIcon name="arrow" className="ml-auto size-5 shrink-0" />
      </Link>
    </>}
  </section>;
}

function OrderPage({ confirmation = false }) {
  const { id } = useParams();
  const accountId = useAuth((state) => state.user?.id);
  const [state, setState] = useState({});
  const [version, refresh] = useStoreRefresh();
  const reload = () => { setState({}); refresh(); };
  useEffect(() => {
    let current = true;
    const request = id ? storeApi.order(id) : storeApi.orders();
    request.then(({ data }) => {
      if (current) setState({ accountId, id, data });
    }).catch((error) => {
      if (current) setState({ accountId, id, error: error.message });
    });
    return () => { current = false; };
  }, [accountId, id, version]);

  if (!accountId || state.accountId !== accountId || state.id !== id) return <PageState label="Loading orders…" />;
  if (state.error) return <PageState type="error" retry={reload} message={state.error} />;
  return id ? <OrderDetails key={id} order={state.data} reload={reload} confirmation={confirmation} />
    : <History orders={state.data} />;
}

export function Orders() { return <OrderPage />; }
export function OrderSuccess() { return <OrderPage confirmation />; }
