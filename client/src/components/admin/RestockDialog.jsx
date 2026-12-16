import { useRef, useState } from 'react';
import { admin } from '../../services/admin';

export function RestockDialog({ product, initialVariantId, onCancel, onSaved }) {
  const variants = product.variants?.filter((variant) => variant.isActive !== false) || [];
  const [variantId, setVariantId] = useState(initialVariantId || variants[0]?.id || '');
  const [delta, setDelta] = useState('10');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);
  const submit = async (event) => {
    event.preventDefault();
    if (inFlight.current || !variantId) return;
    setError('');
    if (!Number.isSafeInteger(Number(delta)) || Number(delta) <= 0) { setError('Enter a positive whole number.'); return; }
    inFlight.current = true;
    setSaving(true);
    try { await admin.restock(product.id, { variantId, delta: Number(delta) }); await onSaved(); }
    catch (reasonError) { setError(reasonError.message); }
    finally { inFlight.current = false; setSaving(false); }
  };
  return <div className="fixed inset-0 z-50 grid place-items-center bg-charcoal/50 p-4" onMouseDown={(event) => { if (!inFlight.current && event.target === event.currentTarget) onCancel(); }}>
    <form role="dialog" aria-modal="true" aria-labelledby="restock-title" onSubmit={submit} className="w-full max-w-md rounded-3xl bg-white p-5 shadow-xl">
      <h2 id="restock-title" className="font-serif text-2xl">Restock {product.name}</h2>
      <label className="mt-4 block text-sm font-medium">Variant<select required value={variantId} onChange={(event) => setVariantId(event.target.value)} className="field">{variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.sku} · {variant.size} / {variant.color} · {variant.stock} in stock</option>)}</select></label>
      <label className="mt-3 block text-sm font-medium">Units to add<input required type="number" min="1" max="100000" step="1" value={delta} onChange={(event) => setDelta(event.target.value)} className="field" /></label>
      {error && <p role="alert" className="mt-3 text-sm text-maroon">{error}</p>}
      <div className="mt-5 flex justify-end gap-3"><button type="button" disabled={saving} onClick={onCancel} className="min-h-11 rounded-full border border-charcoal/20 px-4 disabled:opacity-60">Cancel</button><button disabled={saving || !variantId} className="min-h-11 rounded-full bg-gold px-5 disabled:opacity-60">{saving ? 'Saving…' : 'Add stock'}</button></div>
    </form>
  </div>;
}
