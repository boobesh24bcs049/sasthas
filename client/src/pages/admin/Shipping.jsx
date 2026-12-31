import { useEffect, useRef, useState } from 'react';
import { PageState } from '../../components/common/PageState';
import { admin } from '../../services/admin';

const toForm = ({ flatRate, freeShippingThreshold }) => ({
  flatRate: String(flatRate), freeShippingThreshold: String(freeShippingThreshold),
});

export function Shipping() {
  const [form, setForm] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [revision, setRevision] = useState(0);
  const [feedback, setFeedback] = useState(null);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    let current = true;
    admin.shipping().then(({ data }) => {
      if (current) setForm(toForm(data));
    }).catch((error) => {
      if (current) setLoadError(error.message);
    });
    return () => { current = false; };
  }, [revision]);

  function change(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
    setFeedback(null);
  }

  async function save(event) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setFeedback(null);
    try {
      const { data, message } = await admin.updateShipping({
        flatRate: Number(form.flatRate),
        freeShippingThreshold: Number(form.freeShippingThreshold),
      });
      setForm(toForm(data));
      setFeedback({ message });
    } catch (error) {
      setFeedback({ error: true, message: error.message });
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  if (loadError) return <PageState type="error" message={loadError} retry={() => {
    setLoadError('');
    setRevision((previous) => previous + 1);
  }} />;
  if (!form) return <PageState label="Loading shipping rates…" />;

  return <>
    <h1 className="font-serif text-4xl">Shipping</h1>
    <form onSubmit={save} aria-busy={saving} className="mt-5 max-w-2xl rounded-3xl border border-charcoal/10 bg-white p-5 sm:p-6">
      <fieldset disabled={saving} className="grid min-w-0 gap-5 sm:grid-cols-2">
        <label className="block min-w-0 text-sm font-medium">Flat shipping fee (₹)
          <input className="field" name="flatRate" type="number" inputMode="decimal" min="0" step="0.01" required
            value={form.flatRate} onChange={change} aria-describedby="flat-shipping-help" />
          <span id="flat-shipping-help" className="mt-1 block text-charcoal/75">Charged below the free-shipping threshold.</span>
        </label>
        <label className="block min-w-0 text-sm font-medium">Free shipping from (₹)
          <input className="field" name="freeShippingThreshold" type="number" inputMode="decimal" min="0" step="0.01" required
            value={form.freeShippingThreshold} onChange={change} aria-describedby="shipping-threshold-help" />
          <span id="shipping-threshold-help" className="mt-1 block text-charcoal/75">Minimum order subtotal after discounts.</span>
        </label>
        <div className="sm:col-span-2">
          <button className="min-h-11 rounded-full bg-gold px-5 font-medium disabled:opacity-50">
            {saving ? 'Saving…' : 'Save shipping rates'}
          </button>
        </div>
      </fieldset>
      {feedback && <p role={feedback.error ? 'alert' : 'status'}
        className={`mt-4 rounded-xl p-3 ${feedback.error ? 'bg-blush/40 text-maroon' : 'bg-mint/60'}`}>
        {feedback.message}
      </p>}
    </form>
  </>;
}
