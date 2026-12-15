import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { INR, RAZORPAY_KEY_ID } from '../../config/constants';
import { storeApi } from '../../services/store';
import { useAuth } from '../../store/auth';
import { useCart } from '../../store/cart';

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = resolve;
    script.onerror = () => reject(new Error('Could not load the Razorpay checkout. Check your internet connection and try again.'));
    document.body.appendChild(script);
  });
}

export function Payment() {
  const { id } = useParams();
  const { user } = useAuth();
  const clearCart = useCart((state) => state.clear);
  const [state, setState] = useState({ loading: true });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const load = () => {
    setState({ loading: true });
    storeApi.order(id).then((result) => setState({ order: result.data })).catch((reason) => setState({ error: reason.message }));
  };
  useEffect(load, [id]);

  const pay = async () => {
    if (!RAZORPAY_KEY_ID) return setError('Razorpay test mode is not configured. Add the public test key to client/.env.');
    setBusy(true); setError('');
    try {
      const payment = await storeApi.createPayment({ orderId: id });
      await loadRazorpay();
      const order = state.order;
      const providerOrder = payment.data.providerOrder;
      const checkout = new window.Razorpay({
        key: RAZORPAY_KEY_ID,
        amount: providerOrder.amount,
        currency: providerOrder.currency,
        name: 'Sasthas',
        description: `Order ${order.orderNumber}`,
        order_id: providerOrder.id,
        prefill: { name: user?.name || '', email: user?.email || '', contact: user?.phone || '' },
        theme: { color: '#C9A55C' },
        handler: async (response) => {
          try {
            const verified = await storeApi.verifyPayment({ orderId: id, razorpayOrderId: response.razorpay_order_id, razorpayPaymentId: response.razorpay_payment_id, razorpaySignature: response.razorpay_signature });
            if (verified.data.paymentStatus !== 'paid') throw new Error(verified.message || 'Payment needs review. Check your order status before trying again.');
            clearCart();
            navigate(`/order-success/${id}`, { replace: true });
          } catch (reason) {
            setError(reason.message);
            setBusy(false);
          }
        },
        modal: { ondismiss: () => setBusy(false) },
      });
      checkout.on('payment.failed', (event) => { setError(event.error?.description || 'Payment was not completed. You can retry this order.'); setBusy(false); });
      checkout.open();
    } catch (reason) { setError(reason.message); setBusy(false); }
  };

  if (state.loading) return <div role="status" className="px-5 py-12">Loading order…</div>;
  if (state.error) return <section className="px-5 py-12"><p role="alert" className="text-maroon">{state.error}</p><button onClick={load} className="mt-4 rounded-full border px-5 py-2">Try again</button></section>;
  const { order } = state;

  return <section className="mx-auto max-w-3xl px-5 py-8 md:px-8">
    <Link to="/checkout" className="text-sm underline">← Delivery details</Link>
    <p className="mt-4 text-sm uppercase tracking-[.18em] text-walnut">Checkout · Step 2 of 2</p>
    <h1 className="mt-1 font-serif text-5xl">Review & pay</h1>
    {error && <p role="alert" className="mt-4 rounded-xl bg-maroon/10 p-3 text-maroon">{error}</p>}
    <div className="mt-6 grid gap-5 md:grid-cols-[1.2fr_.8fr]">
      <article className="rounded-3xl border border-charcoal/10 bg-white p-5">
        <h2 className="font-serif text-2xl">Order {order.orderNumber}</h2>
        <ul className="mt-4 space-y-3">{order.items.map((item, index) => <li key={`${item.variantId}-${index}`} className="flex justify-between gap-4"><span>{item.name} · {item.size} / {item.color} × {item.qty}</span><span className="shrink-0">{INR.format(item.price * item.qty)}</span></li>)}</ul>
        <div className="mt-5 space-y-2 border-t border-charcoal/10 pt-4"><p className="flex justify-between"><span>Subtotal</span><span>{INR.format(order.subtotal)}</span></p>{order.discount > 0 && <p className="flex justify-between"><span>Discount {order.couponCode && `(${order.couponCode})`}</span><span>−{INR.format(order.discount)}</span></p>}<p className="flex justify-between"><span>Shipping</span><span>{order.shipping ? INR.format(order.shipping) : 'Free'}</span></p>{order.tax > 0 && <p className="flex justify-between"><span>Tax</span><span>{INR.format(order.tax)}</span></p>}<p className="flex justify-between border-t border-charcoal/10 pt-3 text-lg font-semibold"><span>Total</span><span>{INR.format(order.total)}</span></p></div>
      </article>
      <aside className="h-fit rounded-3xl border border-charcoal/10 bg-white p-5"><h2 className="font-serif text-2xl">Delivering to</h2><p className="mt-3 font-medium">{order.shippingAddress?.fullName}</p><p>{order.shippingAddress?.line1}{order.shippingAddress?.line2 ? `, ${order.shippingAddress.line2}` : ''}</p><p>{order.shippingAddress?.city}, {order.shippingAddress?.state} · {order.shippingAddress?.pincode}</p><p className="mt-1 text-sm">{order.shippingAddress?.phone}</p><p className="mt-4 text-sm text-charcoal/70">Payment is securely processed by Razorpay in test mode.</p><button disabled={busy || order.paymentStatus === 'paid'} onClick={pay} className="mt-5 min-h-12 w-full rounded-full bg-gold font-medium disabled:opacity-60">{busy ? 'Opening secure checkout…' : order.paymentStatus === 'paid' ? 'Already paid' : `Pay ${INR.format(order.total)}`}</button><Link to="/cart" className="mt-4 block text-center text-sm underline">Return to bag</Link></aside>
    </div>
  </section>;
}
