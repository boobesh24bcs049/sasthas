import { useRef, useState } from 'react';
import { admin } from '../../services/admin';
import { AdminDialog } from './AdminDialog';

const transitions = { placed: ['cancelled'], confirmed: ['shipped', 'cancelled'], shipped: ['delivered'] };
const labels = { cancelled: 'Cancel order', shipped: 'Mark shipped', delivered: 'Mark delivered' };
export const statusLabel = (value) => value.replaceAll('_', ' ');

export function OrderStatus({ order, busy, onSaved, demoMode }) {
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);
  const refundStarted = ['requested', 'processing', 'succeeded'].includes(order.refund?.status);
  const fulfillable = order.paymentStatus === 'paid' && !refundStarted;
  const options = (transitions[order.status] || []).filter((next) =>
    next === 'cancelled' || (next === 'delivered' ? ['paid', 'refunded'].includes(order.paymentStatus) : fulfillable));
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
  return <>
    <label className="flex flex-wrap items-center gap-2 text-sm font-medium">Status
      <select value={order.status} disabled={busy || saving} onChange={(event) => { setError(''); setStatus(event.target.value); }}
        className="min-h-11 rounded-xl border border-charcoal/20 bg-white p-2 text-base capitalize disabled:opacity-50">
        {[order.status, ...options].map((value) => <option key={value} value={value}>{statusLabel(value)}</option>)}
      </select>
    </label>
    {status && <AdminDialog title={`${labels[status]} · ${order.orderNumber}`} onCancel={() => setStatus('')} busy={saving}>
      <form onSubmit={submit}>
        <fieldset disabled={saving} className="min-w-0">
          {cancelling && <p className="mt-3">
            {order.paymentStatus === 'demo' ? 'This cancels the demo order and restores its stock.'
              : fulfillable && !demoMode ? 'Cancelling does not refund the payment. You can request a refund separately in the order details.'
                : 'This will cancel the order and record the change in its history.'}
          </p>}
          {status === 'shipped' && <>
            <label className="mt-4 block text-sm font-medium">Courier<input name="carrier" required minLength="2" maxLength="100" className="field" /></label>
            <label className="mt-3 block text-sm font-medium">Tracking ID<input name="trackingNumber" required minLength="2" maxLength="100" className="field" /></label>
          </>}
          <label className="mt-3 block text-sm font-medium">Note for the customer (optional)
            <textarea name="note" maxLength="500" className="field" rows="2" />
          </label>
          {error && <p role="alert" className="mt-3 text-maroon">{error}</p>}
          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <button type="button" onClick={() => setStatus('')} className="rounded-full border border-charcoal/20 px-4">{cancelling ? 'Keep order' : 'Cancel'}</button>
            <button className={`rounded-full px-5 font-medium ${cancelling ? 'bg-maroon text-white' : 'bg-gold'}`}>{saving ? 'Saving…' : labels[status]}</button>
          </div>
        </fieldset>
      </form>
    </AdminDialog>}
  </>;
}
