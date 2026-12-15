import { useEffect, useState } from 'react';
import { PageState } from '../../components/common/PageState';
import { INR } from '../../config/constants';
import { admin } from '../../services/admin';
import { ConfirmDialog } from '../../components/admin/ConfirmDialog';

const freshForm = () => ({ code: '', type: 'percent', value: '', minOrderAmount: '999', maxDiscount: '300', usageLimit: '', expiresAt: '', isActive: true });
const STORE_TIME_ZONE = 'Asia/Kolkata';
const localDate = (value) => {
  if (!value) return '';
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: STORE_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(value));
  const part = (type) => parts.find((item) => item.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
};
const endOfExpiryDay = (value) => new Date(`${value}T23:59:59.999+05:30`);
const toPayload = (form) => ({
  code: form.code.trim().toUpperCase(), type: form.type, value: Number(form.value),
  minOrderAmount: Number(form.minOrderAmount), ...(form.type === 'percent' ? { maxDiscount: form.maxDiscount === '' ? null : Number(form.maxDiscount) } : { maxDiscount: null }),
  usageLimit: form.usageLimit === '' ? undefined : Number(form.usageLimit),
  expiresAt: form.expiresAt ? endOfExpiryDay(form.expiresAt).toISOString() : undefined,
  isActive: form.isActive,
});
const expiryStatus = (coupon) => !coupon.isActive ? 'Disabled' : coupon.expiresAt && new Date(coupon.expiresAt) < new Date() ? 'Expired' : 'Active';

export function Coupons() {
  const [state, setState] = useState({ loading: true });
  const [form, setForm] = useState(freshForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const load = () => { setState({ loading: true }); admin.coupons().then((result) => setState({ data: result.data })).catch((reason) => setState({ error: reason.message })); };
  useEffect(load, []);
  const change = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const submit = async (event) => {
    event.preventDefault(); setError('');
    if (!/^[A-Z0-9]{4,20}$/.test(form.code.trim().toUpperCase())) return setError('Code must be 4–20 letters or digits.');
    if (form.type === 'percent' && (Number(form.value) < 1 || Number(form.value) > 90)) return setError('Percent must be between 1 and 90.');
    if (form.type === 'flat' && Number(form.value) <= 0) return setError('Flat discount must be greater than zero.');
    if (Number(form.minOrderAmount) < 0) return setError('Minimum order cannot be negative.');
    if (form.maxDiscount !== '' && Number(form.maxDiscount) <= 0) return setError('Max discount must be above zero.');
    if (form.usageLimit !== '' && (!Number.isInteger(Number(form.usageLimit)) || Number(form.usageLimit) < 1)) return setError('Usage limit must be a whole number, 1 or more.');
    if (form.expiresAt && endOfExpiryDay(form.expiresAt).getTime() < Date.now()) return setError('Expiry cannot be in the past.');
    setSaving(true);
    try {
      const body = toPayload(form);
      if (editingId) await admin.updateCoupon(editingId, body);
      else await admin.createCoupon(body);
      setForm(freshForm()); setEditingId(null); load();
    } catch (reason) { setError(reason.message); }
    finally { setSaving(false); }
  };
  const edit = (coupon) => {
    setEditingId(coupon.id);
    setForm({ code: coupon.code, type: coupon.type, value: String(coupon.value), minOrderAmount: String(coupon.minOrderAmount), maxDiscount: coupon.maxDiscount == null ? '' : String(coupon.maxDiscount), usageLimit: coupon.usageLimit == null ? '' : String(coupon.usageLimit), expiresAt: localDate(coupon.expiresAt), isActive: coupon.isActive });
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const toggle = async (coupon) => {
    try { await admin.updateCoupon(coupon.id, { isActive: !coupon.isActive }); load(); }
    catch (reason) { setError(reason.message); }
  };
  const remove = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try { await admin.deleteCoupon(pendingDelete.id); setPendingDelete(null); load(); }
    catch (reason) { setPendingDelete((current) => ({ ...current, error: reason.message })); }
    finally { setDeleting(false); }
  };
  if (state.loading) return <PageState />;
  if (state.error) return <PageState type="error" message={state.error} retry={load} />;
  const labelClass = 'block text-sm font-medium text-charcoal';
  return <><h1 className="font-serif text-4xl">Coupons</h1>
    <form onSubmit={submit} className="mt-5 grid gap-4 rounded-3xl border border-charcoal/10 bg-white p-5 sm:grid-cols-2 lg:grid-cols-4">
      <label className={labelClass}>Code<input className="field" autoComplete="off" readOnly={Boolean(editingId)} value={form.code} onChange={(event) => change('code', event.target.value)} required /></label>
      <label className={labelClass}>Type<select className="field" value={form.type} onChange={(event) => change('type', event.target.value)}><option value="percent">Percent</option><option value="flat">Flat</option></select></label>
      <label className={labelClass}>Value<input className="field" type="number" min="1" max={form.type === 'percent' ? 90 : undefined} step="1" value={form.value} onChange={(event) => change('value', event.target.value)} required /></label>
      <label className={labelClass}>Minimum order (₹)<input className="field" type="number" min="0" step="1" value={form.minOrderAmount} onChange={(event) => change('minOrderAmount', event.target.value)} required /></label>
      {form.type === 'percent' && <label className={labelClass}>Max discount (₹)<input className="field" type="number" min="1" step="1" value={form.maxDiscount} onChange={(event) => change('maxDiscount', event.target.value)} /></label>}
      <label className={labelClass}>Usage limit<input className="field" type="number" min="0" step="1" value={form.usageLimit} onChange={(event) => change('usageLimit', event.target.value)} /></label>
      <label className={labelClass}>Expires on (IST)<input className="field" type="date" min={localDate(new Date())} value={form.expiresAt} onChange={(event) => change('expiresAt', event.target.value)} /></label>
      <label className="flex min-h-11 items-center gap-2 self-end text-sm"><input type="checkbox" checked={form.isActive} onChange={(event) => change('isActive', event.target.checked)} /> Active</label>
      <div className="flex gap-3 sm:col-span-2 lg:col-span-4"><button disabled={saving} className="min-h-11 rounded-full bg-gold px-5 disabled:opacity-60">{saving ? 'Saving…' : editingId ? 'Save changes' : 'Create coupon'}</button>{editingId && <button type="button" disabled={saving} onClick={() => { setEditingId(null); setForm(freshForm()); }} className="min-h-11 rounded-full border border-charcoal/20 px-5">Cancel edit</button>}</div>
    </form>
    {error && <p role="alert" className="mt-3 rounded-xl bg-maroon/10 p-3 text-maroon">{error}</p>}
    {!state.data.length ? <p className="mt-5 rounded-2xl border border-charcoal/10 bg-white p-5">No coupons yet</p> : <div className="mt-5 overflow-x-auto rounded-3xl border border-charcoal/10 bg-white"><table className="w-full text-left"><thead><tr className="border-b border-charcoal/10 text-sm text-charcoal"><th className="p-4">Code</th><th className="p-4">Offer</th><th className="p-4">Minimum</th><th className="p-4">Used / Limit</th><th className="p-4">Expires (IST)</th><th className="p-4">Status</th><th className="p-4">Actions</th></tr></thead><tbody>{state.data.map((coupon) => { const status = expiryStatus(coupon); const badge = status === 'Active' ? 'bg-mint text-charcoal' : status === 'Expired' ? 'bg-maroon text-white' : 'bg-cream text-charcoal'; return <tr key={coupon.id} className="border-b border-charcoal/5"><td className="p-4 font-medium">{coupon.code}</td><td className="p-4">{coupon.type === 'percent' ? `${coupon.value}% off${coupon.maxDiscount != null ? `, up to ${INR.format(coupon.maxDiscount)}` : ''}` : `${INR.format(coupon.value)} off`}</td><td className="p-4">{INR.format(coupon.minOrderAmount)}</td><td className="p-4">{coupon.usedCount} / {coupon.usageLimit ?? '∞'}</td><td className="p-4">{coupon.expiresAt ? new Intl.DateTimeFormat('en-IN', { timeZone: STORE_TIME_ZONE }).format(new Date(coupon.expiresAt)) : '—'}</td><td className="p-4"><span className={`rounded-full px-3 py-1 text-sm ${badge}`}>{status}</span></td><td className="p-4"><div className="flex gap-3"><button onClick={() => edit(coupon)} className="underline">Edit</button><button onClick={() => toggle(coupon)} className="text-maroon underline">{coupon.isActive ? 'Deactivate' : 'Activate'}</button><button onClick={() => setPendingDelete({ id: coupon.id, code: coupon.code })} className="text-maroon underline">Delete</button></div></td></tr>; })}</tbody></table></div>}
    {pendingDelete && <ConfirmDialog title={`Delete coupon ${pendingDelete.code}?`} description="This coupon will be permanently removed. Used coupons cannot be deleted; deactivate one instead." error={pendingDelete.error} confirmLabel="Delete coupon" busy={deleting} onCancel={() => setPendingDelete(null)} onConfirm={remove} />}
  </>;
}
