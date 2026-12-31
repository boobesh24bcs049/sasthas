import { useRef, useState } from 'react';
import { orderStatusLabel } from '../../config/orderStatus';
import { admin } from '../../services/admin';
import { AdminDialog } from './AdminDialog';

const transitions = {
  placed: ['confirmed', 'cancelled'],
  confirmed: ['packed', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['out_for_delivery'],
  out_for_delivery: ['delivered', 'delivery_failed'],
  delivery_failed: ['out_for_delivery', 'cancelled'],
};
const labels = {
  cancelled: 'Cancel order', confirmed: 'Confirm order', packed: 'Mark packed', shipped: 'Mark shipped',
  out_for_delivery: 'Mark out for delivery', delivered: 'Mark delivered', delivery_failed: 'Mark delivery failed',
};

export function OrderStatus({ order, busy, onSaved, demoMode }) {
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);
  const demo = order.paymentStatus === 'demo';
  const refundStarted = ['requested', 'processing', 'succeeded'].includes(order.refund?.status);
  const fulfillable = (demo || order.paymentStatus === 'paid') && !refundStarted;
  const trackable = demo || ['paid', 'refunded'].includes(order.paymentStatus);
  const options = (transitions[order.status] || []).filter((next) =>
    next === 'cancelled' || (['out_for_delivery', 'delivered', 'delivery_failed'].includes(next) ? trackable : fulfillable));
  if (!options.length) return null;

  const submit = async (event) => {
    event.preventDefault();
    if (inFlight.current || !options.includes(status)) return;
    const form = new FormData(event.currentTarget);
    const body = { status, note: form.get('note').trim() };
    if (status === 'shipped') {
      body.carrier = form.get('carrier').trim();
      body.trackingNumber = form.get('trackingNumber').trim();
      if (body.carrier.length < 2 || body.trackingNumber.length < 2) {
        setError('Enter a courier and tracking ID with at least two characters each.');
        return;
      }
    }
    inFlight.current = true;
    setSaving(true);
    setError('');
    try {
      const result = await admin.updateOrder(order.id, body);
      setStatus('');
      onSaved(result.message);
    } catch (reason) { setError(reason.message); }
    finally { setSaving(false); inFlight.current = false; }
  };

  const cancelling = status === 'cancelled';
  const returningToStore = cancelling && order.status === 'delivery_failed';
  const retryingDelivery = status === 'out_for_delivery' && order.status === 'delivery_failed';
  const actionLabel = returningToStore ? 'Return to store and cancel' : retryingDelivery ? 'Retry delivery' : labels[status];
  return <>
    <label className="flex flex-wrap items-center gap-2 text-sm font-medium">Status
      <select value={order.status} disabled={busy || saving} onChange={(event) => { setError(''); setStatus(event.target.value); }}
        className="min-h-11 rounded-xl border border-charcoal/20 bg-white p-2 text-base disabled:opacity-50">
        {[order.status, ...options].map((value) => <option key={value} value={value}>{orderStatusLabel(value)}</option>)}
      </select>
    </label>
    {status && <AdminDialog title={`${actionLabel} · ${order.orderNumber}`} onCancel={() => setStatus('')} busy={saving}>
      <form onSubmit={submit}>
        <fieldset disabled={saving} className="min-w-0">
          {cancelling && <p className="mt-3">
            {demo ? 'This ends the simulation and restores the demo order’s stock.'
              : returningToStore ? 'Confirm the parcel has arrived back at the store. This cancels the order and restores its stock. Refunds are handled separately.'
              : fulfillable && !demoMode ? 'Cancelling does not refund the payment. You can request a refund separately in the order details.'
                : 'This will cancel the order and record the change in its history.'}
          </p>}
          {status === 'shipped' && <>
            {demo && <p className="mt-3">Use a test courier and tracking ID to simulate dispatch.</p>}
            <label className="mt-4 block text-sm font-medium">Courier<input name="carrier" required minLength="2" maxLength="100" className="field" /></label>
            <label className="mt-3 block text-sm font-medium">Tracking ID<input name="trackingNumber" required minLength="2" maxLength="100" className="field" /></label>
          </>}
          <label className="mt-3 block text-sm font-medium">Note for the customer (optional)
            <textarea name="note" maxLength="500" className="field" rows="2" />
          </label>
          {error && <p role="alert" className="mt-3 text-maroon">{error}</p>}
          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <button type="button" onClick={() => setStatus('')} className="min-h-11 rounded-full border border-charcoal/20 px-4">{cancelling ? 'Keep order' : 'Cancel'}</button>
            <button className={`min-h-11 rounded-full px-5 font-medium ${cancelling ? 'bg-maroon text-white' : 'bg-gold'}`}>{saving ? 'Saving…' : actionLabel}</button>
          </div>
        </fieldset>
      </form>
    </AdminDialog>}
  </>;
}
