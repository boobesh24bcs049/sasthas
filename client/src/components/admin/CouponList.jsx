import { INR } from '../../config/constants';

const expiry = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium' });

export function CouponList({ busy, coupons, edit, toggle, remove }) {
  if (!coupons.length) return <p className="mt-5 rounded-2xl border border-charcoal/10 bg-white p-5">No coupons yet</p>;
  return <ul className="mt-5 grid gap-4 lg:grid-cols-2">
    {coupons.map((coupon) => {
      const expired = coupon.expiresAt && new Date(coupon.expiresAt) <= new Date();
      const exhausted = coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit;
      const status = !coupon.isActive ? 'Disabled' : expired ? 'Expired' : exhausted ? 'Limit reached' : 'Active';
      const badge = status === 'Active' ? 'bg-mint' : status !== 'Disabled' ? 'bg-maroon text-white' : 'bg-cream';
      return <li key={coupon.id} className="flex min-w-0 flex-col rounded-3xl border border-charcoal/10 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold tracking-wide">{coupon.code}</h2>
          <span className={'rounded-full px-3 py-1 text-sm ' + badge}>{status}</span>
        </div>
        <p className="mb-4 mt-2 font-serif text-2xl">
          {coupon.type === 'percent' ? coupon.value + '%' : INR.format(coupon.value)} off
          {coupon.maxDiscount != null && <span className="font-sans text-base"> up to {INR.format(coupon.maxDiscount)}</span>}
        </p>
        <dl className="mb-4 space-y-1 tabular-nums">
          <div className="flex justify-between gap-2"><dt>Minimum order</dt><dd>{INR.format(coupon.minOrderAmount)}</dd></div>
          <div className="flex justify-between gap-2"><dt>Uses</dt><dd>{coupon.usedCount} / {coupon.usageLimit ?? 'Unlimited'}</dd></div>
          <div className="flex justify-between gap-2"><dt>Expires (IST)</dt><dd>{coupon.expiresAt ? expiry.format(new Date(coupon.expiresAt)) : 'No expiry'}</dd></div>
        </dl>
        <div className="mt-auto flex flex-wrap gap-2 border-t border-charcoal/10 pt-3">
          <button disabled={busy} className="min-w-14 rounded-full border border-charcoal/20 px-3" onClick={() => edit(coupon)}>Edit</button>
          <button disabled={busy || (!coupon.isActive && (expired || exhausted))} className="rounded-full border border-charcoal/20 px-3 disabled:opacity-50" onClick={() => toggle(coupon)}>{coupon.isActive ? 'Deactivate' : 'Activate'}</button>
          {coupon.usedCount === 0 && <button disabled={busy} className="rounded-full bg-maroon px-3 text-white" onClick={() => remove(coupon)}>Delete</button>}
          {!coupon.isActive && (expired || exhausted) && <p className="text-sm text-maroon">Edit {expired ? 'the expiry date' : 'the usage limit'} before activating.</p>}
        </div>
      </li>;
    })}
  </ul>;
}
