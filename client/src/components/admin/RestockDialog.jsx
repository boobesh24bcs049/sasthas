import { useRef, useState } from 'react';
import { admin } from '../../services/admin';
import { AdminDialog } from './AdminDialog';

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
  return <AdminDialog title={`Restock ${product.name}`} onCancel={onCancel} busy={saving}>
    <form onSubmit={submit}>
      <fieldset disabled={saving} className="min-w-0">
      <label className="mt-4 block text-sm font-medium">Variant<select required value={variantId} onChange={(event) => setVariantId(event.target.value)} className="field">{variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.sku} · {variant.size} / {variant.color} · {variant.stock} in stock</option>)}</select></label>
      <label className="mt-3 block text-sm font-medium">Units to add<input required type="number" min="1" max="100000" step="1" value={delta} onChange={(event) => setDelta(event.target.value)} className="field" /></label>
      </fieldset>
      {error && <p role="alert" className="mt-3 text-sm text-maroon">{error}</p>}
      <div className="mt-5 flex justify-end gap-3"><button type="button" disabled={saving} onClick={onCancel} className="min-h-11 rounded-full border border-charcoal/20 px-4 disabled:opacity-60">Cancel</button><button disabled={saving || !variantId} className="min-h-11 rounded-full bg-gold px-5 disabled:opacity-60">{saving ? 'Saving…' : 'Add stock'}</button></div>
    </form>
  </AdminDialog>;
}
