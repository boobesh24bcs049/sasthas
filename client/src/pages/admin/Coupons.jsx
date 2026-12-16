import { useEffect, useState } from 'react';
import { PageState } from '../../components/common/PageState';
import { CouponList } from '../../components/admin/CouponList';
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
  usageLimit: form.usageLimit === '' ? null : Number(form.usageLimit),
  expiresAt: form.expiresAt ? endOfExpiryDay(form.expiresAt).toISOString() : null,
  isActive: form.isActive,
});


export function Coupons() {
  const [state, setState] = useState({ loading: true });
  const [form, setForm] = useState(freshForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [updating, setUpdating] = useState(false);
  const busy = saving || deleting || updating;
  const reset = () => { setForm(freshForm()); setEditingId(null); setError(''); };
  const load = () => { setState({ loading: true }); admin.coupons().then((result) => setState({ data: result.data })).catch((reason) => setState({ error: reason.message })); };
  useEffect(load, []);
  const change = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setError('');
    if (!/^[A-Z0-9]{4,20}$/.test(form.code.trim().toUpperCase())) return setError('Code must be 4–20 letters or digits.');
    if (form.type === 'percent' && (Number(form.value) < 1 || Number(form.value) > 90)) return setError('Percent must be between 1 and 90.');
    if (form.type === 'flat' && Number(form.value) <= 0) return setError('Flat discount must be greater than zero.');
    if (Number(form.minOrderAmount) < 0) return setError('Minimum order cannot be negative.');
    if (form.type === 'percent' && form.maxDiscount !== '' && Number(form.maxDiscount) <= 0) return setError('Max discount must be above zero.');
    if (form.usageLimit !== '' && (!Number.isInteger(Number(form.usageLimit)) || Number(form.usageLimit) < 1)) return setError('Usage limit must be a whole number, 1 or more.');
    if (form.expiresAt && endOfExpiryDay(form.expiresAt).getTime() < Date.now()) return setError('Expiry cannot be in the past.');
    setSaving(true);
    try {
      const body = toPayload(form);
      if (editingId) await admin.updateCoupon(editingId, body);
      else await admin.createCoupon(body);
      reset(); load();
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
    if (busy) return;
    setUpdating(true);
    setError('');
    try {
      await admin.updateCoupon(coupon.id, { isActive: !coupon.isActive });
      if (editingId === coupon.id) change('isActive', !coupon.isActive);
      load();
    } catch (reason) { setError(reason.message); }
    finally { setUpdating(false); }
  };
  const remove = async () => {
    if (!pendingDelete || busy) return;
    setDeleting(true);
    try {
      await admin.deleteCoupon(pendingDelete.id);
      if (editingId === pendingDelete.id) reset();
      setPendingDelete(null);
      load();
    }
    catch (reason) { setPendingDelete((current) => ({ ...current, error: reason.message })); }
    finally { setDeleting(false); }
  };
  if (state.loading) return <PageState />;
  if (state.error) return <PageState type="error" message={state.error} retry={load} />;
  const labelClass = 'block text-sm font-medium text-charcoal';
  return <><h1 className="font-serif text-4xl">Coupons</h1>
    <form onSubmit={submit}>
      <fieldset disabled={busy} className="mt-5 grid min-w-0 gap-4 rounded-3xl border border-charcoal/10 bg-white p-5 sm:grid-cols-2 xl:grid-cols-4">
      <label className={labelClass}>Code<input className="field" autoComplete="off" maxLength="20" readOnly={Boolean(editingId && state.data.find((coupon) => coupon.id === editingId)?.usedCount)} value={form.code} onChange={(event) => change('code', event.target.value)} required /></label>
      <label className={labelClass}>Type<select className="field" value={form.type} onChange={(event) => change('type', event.target.value)}><option value="percent">Percent</option><option value="flat">Flat</option></select></label>
      <label className={labelClass}>Value<input className="field" type="number" min={form.type === 'percent' ? 1 : 0.01} max={form.type === 'percent' ? 90 : undefined} step="0.01" value={form.value} onChange={(event) => change('value', event.target.value)} required /></label>
      <label className={labelClass}>Minimum order (₹)<input className="field" type="number" min="0" step="0.01" value={form.minOrderAmount} onChange={(event) => change('minOrderAmount', event.target.value)} required /></label>
      {form.type === 'percent' && <label className={labelClass}>Max discount (₹)<input className="field" type="number" min="0.01" step="0.01" value={form.maxDiscount} onChange={(event) => change('maxDiscount', event.target.value)} /></label>}
      <label className={labelClass}>Usage limit<input className="field" type="number" min="1" step="1" value={form.usageLimit} onChange={(event) => change('usageLimit', event.target.value)} /></label>
      <label className={labelClass}>Expires on (IST)<input className="field" type="date" min={localDate(new Date())} value={form.expiresAt} onChange={(event) => change('expiresAt', event.target.value)} /></label>
      <label className="flex min-h-11 items-center gap-2 self-end text-sm"><input type="checkbox" checked={form.isActive} onChange={(event) => change('isActive', event.target.checked)} /> Active</label>
      <div className="flex flex-wrap gap-3 sm:col-span-2 xl:col-span-4"><button disabled={saving} className="min-h-11 rounded-full bg-gold px-5 disabled:opacity-60">{saving ? 'Saving…' : editingId ? 'Save changes' : 'Create coupon'}</button>{editingId && <button type="button" disabled={saving} onClick={reset} className="min-h-11 rounded-full border border-charcoal/20 px-5">Cancel edit</button>}</div>
      </fieldset>
    </form>
    {error && <p role="alert" className="mt-3 rounded-xl bg-maroon/10 p-3 text-maroon">{error}</p>}
    <CouponList busy={busy} coupons={state.data} edit={edit} toggle={toggle} remove={setPendingDelete} />
    {pendingDelete && <ConfirmDialog title={`Delete coupon ${pendingDelete.code}?`} description="This coupon will be permanently removed. Used coupons cannot be deleted; deactivate one instead." error={pendingDelete.error} confirmLabel="Delete coupon" busy={deleting} onCancel={() => setPendingDelete(null)} onConfirm={remove} />}
  </>;
}
