import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { INR } from '../../config/constants';
import { storeApi } from '../../services/store';

const statusLabel = (status) => status?.replaceAll('_', ' ') || 'pending';

function RefundStatus({ order }) {
  const message = {
    requested: 'Your refund has been requested.',
    processing: 'Your refund is being processed.',
    succeeded: 'Your payment was refunded.',
    failed: 'Your refund needs attention. Contact us with your order number.',
  }[order.refund?.status];
  return message ? <p role="status" className="mt-4 rounded-xl bg-sky p-3">{message}</p> : null;
}

export function OrderSuccess() {
  const { id } = useParams();
  const [state, setState] = useState({ loading: true });
  useEffect(() => { storeApi.order(id).then((result) => setState({ order: result.data })).catch((error) => setState({ error: error.message })); }, [id]);
  if (state.loading) return <div role="status" className="px-5 py-12">Confirming your order…</div>;
  if (state.error) return <section className="px-5 py-12"><p role="alert">{state.error}</p><Link className="mt-4 inline-block underline" to="/orders">View your orders</Link></section>;
  const { order } = state;
  return <section className="mx-auto max-w-2xl px-5 py-12 text-center"><p className="text-sm uppercase tracking-[.18em] text-walnut">Sasthas</p><h1 className="mt-2 font-serif text-5xl">{order.status === 'cancelled' ? 'This order was cancelled' : order.paymentStatus === 'paid' ? 'Thank you for your order.' : 'Your order is being confirmed.'}</h1><p className="mt-4">Order number <strong>{order.orderNumber}</strong></p><p className="mt-2 text-charcoal/75">Payment: {statusLabel(order.paymentStatus)} · Order: {statusLabel(order.status)}</p><RefundStatus order={order} /><div className="mt-7 flex flex-wrap justify-center gap-3"><Link to={`/orders/${order._id}`} className="min-h-11 rounded-full bg-gold px-5 py-3">View order</Link><Link to="/shop" className="min-h-11 rounded-full border border-charcoal/20 px-5 py-3">Continue shopping</Link></div></section>;
}

export function Orders() {
  const { id } = useParams();
  const [state, setState] = useState({ loading: true });
  const [notice, setNotice] = useState('');
  const [reason, setReason] = useState('');
  const load = () => {
    setState({ loading: true });
    (id ? storeApi.order(id).then((result) => ({ data: result.data })) : storeApi.orders()).then((result) => setState(id ? { order: result.data } : { orders: result.data })).catch((error) => setState({ error: error.message }));
  };
  useEffect(load, [id]);
  const cancel = async () => { try { await storeApi.cancelOrder(id); setNotice('Order cancelled.'); load(); } catch (error) { setNotice(error.message); } };
  const requestReturn = async (event) => { event.preventDefault(); try { await storeApi.requestReturn(id, { reason }); setNotice('Return request submitted.'); load(); } catch (error) { setNotice(error.message); } };
  if (state.loading) return <div role="status" className="px-5 py-12">Loading your orders…</div>;
  if (state.error) return <section className="px-5 py-12"><p role="alert" className="text-maroon">{state.error}</p><button onClick={load} className="mt-4 rounded-full border px-5 py-2">Try again</button></section>;
  if (!id) return <section className="px-5 py-8 md:px-12"><h1 className="font-serif text-5xl">My orders</h1>{state.orders.length ? <div className="mt-6 space-y-3">{state.orders.map((order) => <article key={order._id} className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-charcoal/10 bg-white p-5"><div><Link to={`/orders/${order._id}`} className="font-medium underline">{order.orderNumber}</Link><p className="mt-1 text-sm text-charcoal/70">{new Date(order.createdAt).toLocaleDateString('en-IN')} · {order.items.length} {order.items.length === 1 ? 'item' : 'items'}</p></div><div className="text-right"><p className="font-semibold">{INR.format(order.total)}</p><p className="capitalize text-sm">{statusLabel(order.status)} · {statusLabel(order.paymentStatus)}</p></div></article>)}</div> : <div className="mt-6 rounded-3xl border border-charcoal/10 bg-white p-6"><p>Your order history will appear here.</p><Link to="/shop" className="mt-3 inline-block underline">Shop the collection</Link></div>}</section>;
  const { order } = state;
  return <section className="px-5 py-8 md:px-12"><Link to="/orders" className="text-sm underline">← My orders</Link><h1 className="mt-3 font-serif text-4xl">{order.orderNumber}</h1>{notice && <p role="status" className="mt-4 rounded-xl bg-sky p-3">{notice}</p>}<RefundStatus order={order} /><div className="mt-5 grid gap-5 md:grid-cols-2"><article className="rounded-3xl border border-charcoal/10 bg-white p-5"><h2 className="font-serif text-2xl">Delivery</h2><p className="mt-3">{order.shippingAddress?.fullName}</p><p>{order.shippingAddress?.line1}{order.shippingAddress?.line2 ? `, ${order.shippingAddress.line2}` : ''}</p><p>{order.shippingAddress?.city}, {order.shippingAddress?.state} · {order.shippingAddress?.pincode}</p><p className="mt-4 capitalize">Order status: {statusLabel(order.status)}</p><p className="capitalize">Payment status: {statusLabel(order.paymentStatus)}</p></article><article className="rounded-3xl border border-charcoal/10 bg-white p-5"><h2 className="font-serif text-2xl">Order total</h2><p className="mt-3 flex justify-between"><span>Subtotal</span><span>{INR.format(order.subtotal)}</span></p>{order.discount > 0 && <p className="mt-1 flex justify-between"><span>Discount</span><span>−{INR.format(order.discount)}</span></p>}<p className="mt-1 flex justify-between"><span>Shipping</span><span>{order.shipping ? INR.format(order.shipping) : 'Free'}</span></p><p className="mt-3 flex justify-between border-t border-charcoal/10 pt-3 font-semibold"><span>Total</span><span>{INR.format(order.total)}</span></p></article></div><article className="mt-5 rounded-3xl border border-charcoal/10 bg-white p-5"><h2 className="font-serif text-2xl">Items</h2><ul className="mt-4 space-y-3">{order.items.map((item, index) => <li key={`${item.variantId}-${index}`} className="flex justify-between gap-4"><span>{item.name} · {item.size} / {item.color} × {item.qty}</span><span>{INR.format(item.price * item.qty)}</span></li>)}</ul></article>{order.statusHistory?.length > 0 && <article className="mt-5 rounded-3xl border border-charcoal/10 bg-white p-5"><h2 className="font-serif text-2xl">Updates</h2><ol className="mt-4 space-y-3">{order.statusHistory.map((entry, index) => <li key={`${entry.status}-${entry.at}-${index}`}><span className="capitalize font-medium">{statusLabel(entry.status)}</span><span className="ml-2 text-sm text-charcoal/65">{new Date(entry.at).toLocaleString('en-IN')}</span>{entry.note && <p className="text-sm">{entry.note}</p>}</li>)}</ol></article>}{['placed', 'confirmed'].includes(order.status) && <button onClick={cancel} className="mt-5 min-h-11 rounded-full border border-maroon px-5 text-maroon">Cancel order</button>}{order.status === 'delivered' && <form onSubmit={requestReturn} className="mt-5 rounded-3xl border border-charcoal/10 bg-white p-5"><h2 className="font-serif text-2xl">Request a return</h2><label className="mt-3 block">Reason<textarea className="field min-h-24" value={reason} onChange={(event) => setReason(event.target.value)} minLength="2" maxLength="300" required /></label><button className="mt-3 min-h-11 rounded-full bg-gold px-5">Submit return request</button></form>}</section>;
}
