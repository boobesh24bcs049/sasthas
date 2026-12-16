import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { PageState } from '../../components/common/PageState';
import { DeliveryAddress, PurchaseAccount, PurchaseItems, PurchaseLayout, PurchasePanel, PurchaseTotals, purchaseMoney } from '../../components/store/PurchaseLayout';
import { BRAND_NAME, RAZORPAY_KEY_ID } from '../../config/constants';
import { storeApi } from '../../services/store';
import { useAuth } from '../../store/auth';
import { useCart } from '../../store/cart';

let gatewayScript;

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  gatewayScript ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const fail = () => {
      window.clearTimeout(timeout);
      script.remove();
      reject(new Error('Couldn’t open Razorpay. Check your connection and try again.'));
    };
    const timeout = window.setTimeout(fail, 15000);
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onerror = fail;
    script.onload = () => {
      if (!window.Razorpay) { fail(); return; }
      window.clearTimeout(timeout);
      resolve(window.Razorpay);
    };
    document.head.appendChild(script);
  }).catch((error) => {
    gatewayScript = undefined;
    throw error;
  });
  return gatewayScript;
}

export function Payment() {
  const { id } = useParams();
  return <OrderPayment key={id} id={id} />;
}

function OrderPayment({ id }) {
  const user = useAuth((state) => state.user);
  const refreshCart = useCart((state) => state.refresh);
  const navigate = useNavigate();
  const [state, setState] = useState({ loading: true });
  const [version, setVersion] = useState(0);
  const [stage, setStage] = useState('idle');
  const [feedback, setFeedback] = useState(null);
  const attempt = useRef(null);
  const mounted = useRef(false);

  useEffect(() => {
    let current = true;
    mounted.current = true;
    setState({ loading: true });
    storeApi.order(id)
      .then(({ data }) => { if (current) setState({ order: data }); })
      .catch((reason) => { if (current) setState({ error: reason.message }); });
    return () => { current = false; mounted.current = false; };
  }, [id, version]);

  const order = state.order;
  const payable = order?.status === 'placed' && ['pending', 'failed'].includes(order.paymentStatus);
  const finishPayment = (currentOrder) => {
    if (currentOrder.status === 'cancelled' || currentOrder.paymentStatus === 'refunded') {
      if (mounted.current) navigate(`/orders/${id}`, { replace: true });
      return true;
    }
    if (currentOrder.paymentStatus !== 'paid') return false;
    if (useAuth.getState().user?.id === user?.id) refreshCart().catch(() => {});
    if (mounted.current) navigate(`/order-success/${id}`, { replace: true });
    return true;
  };

  const pay = async () => {
    if (attempt.current || !payable || stage !== 'idle' || !RAZORPAY_KEY_ID) return;
    const current = { verifying: false, failed: false };
    attempt.current = current;
    setFeedback(null);
    setStage('opening');

    const release = (nextStage, nextFeedback) => {
      if (attempt.current !== current) return;
      attempt.current = null;
      if (mounted.current) {
        setStage(nextStage);
        setFeedback(nextFeedback);
      }
    };

    try {
      const { data } = await storeApi.createPayment({ orderId: id });
      if (!mounted.current) return;
      if (data.order && finishPayment(data.order)) return;
      if (!data.providerOrder?.id) throw new Error('The payment window couldn’t be prepared. Try again.');
      const Razorpay = await loadRazorpay();
      if (!mounted.current) return;
      const checkout = new Razorpay({
        key: RAZORPAY_KEY_ID,
        amount: data.providerOrder.amount,
        currency: data.providerOrder.currency,
        name: BRAND_NAME,
        description: `Order ${order.orderNumber}`,
        order_id: data.providerOrder.id,
        prefill: { name: user?.name || '', email: user?.email || '', contact: user?.phone || '' },
        theme: { color: '#C9A55C' },
        handler: async (response) => {
          if (current.verifying) return;
          current.verifying = true;
          if (mounted.current) setStage('verifying');
          try {
            const { data: verified } = await storeApi.verifyPayment({
              orderId: id,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            if (finishPayment(verified)) return;
          } catch {
            // A network failure can happen after the payment was collected.
          }
          release('review', { message: 'Payment confirmation is pending. Check the order status before paying again.' });
        },
        modal: { ondismiss: () => {
          if (current.verifying) return;
          release('idle', current.failed
            ? { message: 'Payment didn’t complete. You can retry this order.', error: true }
            : { message: 'Payment window closed. Your order is still available.' });
        } },
      });
      checkout.on('payment.failed', () => { current.failed = true; });
      checkout.open();
    } catch (reason) {
      release(reason.status === 409 ? 'review' : 'idle', { message: reason.message, error: true });
    }
  };

  const checkStatus = async () => {
    if (attempt.current || stage !== 'review') return;
    const current = {};
    attempt.current = current;
    setStage('checking');
    try {
      const { data } = await storeApi.order(id);
      if (!mounted.current || finishPayment(data)) return;
      setState({ order: data });
      setFeedback({ message: 'Payment is still unconfirmed. Check My Orders before attempting another payment.' });
    } catch (reason) {
      if (mounted.current) setFeedback({ message: reason.message, error: true });
    } finally {
      if (attempt.current === current) attempt.current = null;
      if (mounted.current) setStage('review');
    }
  };

  const locked = stage === 'opening' || stage === 'verifying' || stage === 'checking';
  const statusNeedsReview = stage === 'review' || stage === 'checking';
  const summaryItems = order?.items.map((item, index) => ({
    id: `${item.variantId}-${index}`, name: item.name, image: item.image, size: item.size,
    color: item.color, qty: item.qty, total: item.price * item.qty,
  }));
  const deliveryState = { addressId: order?.shippingAddress?._id, couponCode: order?.couponCode };
  const canLeavePayment = !locked && !statusNeedsReview && payable;

  return <PurchaseLayout step={2} title="Review and pay" navigationLocked={!canLeavePayment} bagState={deliveryState} deliveryState={deliveryState}>
    {state.loading ? <PageState label="Loading your order…" /> : state.error ? (
      <PageState type="error" message={state.error} retry={() => setVersion((current) => current + 1)} />
    ) : <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8">
      <div className="min-w-0 space-y-5">
        <PurchasePanel title={`Order ${order.orderNumber}`}>
          <PurchaseItems items={summaryItems} />
        </PurchasePanel>
        <PurchaseAccount user={user} />
        <PurchasePanel title="Delivery address">
          <div className="mt-3">{order.shippingAddress ? <DeliveryAddress address={order.shippingAddress} /> : <p className="text-sm text-charcoal/75">Delivery address unavailable.</p>}</div>
          {canLeavePayment && <Link to="/checkout" state={deliveryState} className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-maroon underline underline-offset-4">Edit delivery address</Link>}
        </PurchasePanel>
        <PurchasePanel title="Payment method">
          {RAZORPAY_KEY_ID ? <>
            <p className="mt-3 font-medium">Online payment via Razorpay</p>
            {canLeavePayment && <p className="mt-1 text-sm text-charcoal/75">Choose an available payment option when Razorpay opens.</p>}
            {payable && RAZORPAY_KEY_ID.startsWith('rzp_test_') && <p className="mt-3 rounded-lg bg-sky/60 p-3 text-sm">Test payment. No money will be collected.</p>}
          </> : <p role="status" className="mt-3 text-sm text-charcoal/75">Online payment is currently unavailable.</p>}
        </PurchasePanel>
      </div>
      <PurchasePanel title="Payment summary" sticky>
        <div className="mt-4"><PurchaseTotals
          subtotal={order.subtotal}
          couponCode={order.couponCode}
          discount={order.discount}
          shipping={order.shipping}
          tax={order.tax}
          total={order.total}
        /></div>
        {feedback && <p role={feedback.error ? 'alert' : 'status'} className={`mt-4 rounded-lg p-3 text-sm ${feedback.error ? 'bg-maroon/10 text-maroon' : 'bg-sky/60'}`}>{feedback.message}</p>}
        {!payable ? <>
          <p className="mt-4 text-sm text-charcoal/75">This order is {order.status.replaceAll('_', ' ')}. View it for the latest payment status.</p>
          <Link to={`/orders/${id}`} className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-gold px-5 font-semibold">View order</Link>
        </> : statusNeedsReview ? (
          <button type="button" disabled={locked} onClick={checkStatus} className="mt-5 min-h-12 w-full rounded-full border border-charcoal/20 px-5 font-semibold disabled:opacity-50">
            {stage === 'checking' ? 'Checking payment…' : 'Check payment status'}
          </button>
        ) : RAZORPAY_KEY_ID ? <>
          <button type="button" disabled={locked} onClick={pay} className="mt-3 min-h-12 w-full rounded-full bg-gold px-5 font-semibold hover:bg-gold/85 disabled:opacity-50">
            {stage === 'opening' ? 'Opening Razorpay…' : stage === 'verifying' ? 'Confirming payment…' : `Pay ${purchaseMoney.format(order.total)}`}
          </button>
        </> : null}
        {!locked && payable && <div className="mt-2 flex flex-wrap justify-between gap-x-3">
          {canLeavePayment && <Link to="/cart" state={deliveryState} className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4">Return to bag</Link>}
          <Link to={`/orders/${id}`} className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4">View order</Link>
        </div>}
      </PurchasePanel>
    </div>}
  </PurchaseLayout>;
}
