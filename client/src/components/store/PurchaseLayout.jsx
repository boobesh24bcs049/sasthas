import { useId } from 'react';
import { Link } from 'react-router-dom';
import { imageUrl, INR } from '../../config/constants';
import { orderStatusLabel } from '../../config/orderStatus';
import { policyLinks } from '../../config/storePolicies';

export const purchaseMoney = INR;

export const blankAddress = {
  label: '', fullName: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '', isDefault: false,
};
const addressFields = [
  { key: 'label', label: 'Address label', placeholder: 'e.g. Home', maxLength: 50 },
  { key: 'fullName', label: 'Recipient name', autoComplete: 'shipping name', minLength: 2, maxLength: 120 },
  { key: 'phone', label: 'Delivery phone (optional)', autoComplete: 'shipping tel', type: 'tel', inputMode: 'numeric', minLength: 7, maxLength: 25 },
  { key: 'line1', label: 'Street address', autoComplete: 'shipping address-line1', minLength: 3, maxLength: 200, wide: true },
  { key: 'line2', label: 'Apartment or landmark (optional)', autoComplete: 'shipping address-line2', maxLength: 200, wide: true },
  { key: 'city', label: 'City', autoComplete: 'shipping address-level2', minLength: 2, maxLength: 80 },
  { key: 'state', label: 'State or union territory', autoComplete: 'shipping address-level1' },
  { key: 'pincode', label: 'PIN code', autoComplete: 'shipping postal-code', inputMode: 'numeric', pattern: '[0-9]{6}', maxLength: 6 },
];

const states = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar',
  'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh',
  'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland',
  'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

export function AddressFields({ address, onChange }) {
  const prefix = useId();
  return addressFields.map(({ key, label, wide, ...attributes }) => {
    const control = {
      ...attributes,
      id: prefix + key,
      value: address[key],
      required: key !== 'line2' && key !== 'phone',
      onChange: (event) => onChange(key, event.target.value),
      className: 'field text-base',
    };
    return <div key={key} className={`min-w-0 text-sm font-medium ${wide ? 'sm:col-span-2' : ''}`}>
      <label htmlFor={control.id}>{label}</label>
      {key === 'state' ? <select {...control}>
        <option value="" disabled>Select a state or union territory</option>
        {address.state && !states.includes(address.state) && <option>{address.state}</option>}
        {states.map((state) => <option key={state}>{state}</option>)}
      </select> : <input {...control} />}
    </div>;
  });
}

const steps = [
  { label: 'Shopping bag', to: '/cart' },
  { label: 'Delivery', to: '/checkout' },
  { label: 'Payment method' },
];

export function PurchaseLayout({ step, title, bagState, deliveryState, navigationLocked = false, demo = false, children }) {
  return <section className="mx-auto max-w-6xl px-4 pb-12 pt-6 [overflow-wrap:anywhere] sm:px-6 md:pt-9 lg:px-8">
    {!demo && <nav aria-label="Checkout progress" className="max-w-lg rounded-2xl border border-gold/35 bg-white p-1.5">
      <ol role="list" className="grid grid-cols-3 gap-1 sm:gap-2">
        {steps.map(({ label, to }, index) => {
          const current = index === step;
          const complete = index < step;
          const className = `flex min-h-11 items-center justify-center gap-1 rounded-xl px-1 text-center text-xs leading-snug sm:gap-2 sm:px-2 sm:text-sm ${current ? 'bg-mint/65 font-semibold' : 'text-charcoal/80'}`;
          const badge = current ? 'border-charcoal bg-charcoal text-white' : 'border-charcoal/30';
          const content = <><span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded-full border text-[10px] ${badge}`}>{complete ? '✓' : index + 1}</span>{label}</>;
          return <li key={label} className="min-w-0">
            {complete && !navigationLocked
              ? <Link to={to} state={to === '/checkout' ? deliveryState : bagState} className={`${className} hover:bg-cream hover:text-maroon`}>{content}</Link>
              : <span aria-current={current ? 'step' : undefined} className={className}>{content}</span>}
          </li>;
        })}
      </ol>
    </nav>}
    <h1 className="mb-6 mt-4 font-serif text-4xl leading-tight sm:text-5xl md:mb-8">{title}</h1>
    {children}
    {step > 0 && <nav aria-label="Checkout policies" className="mt-6 flex flex-wrap gap-x-5 border-t border-charcoal/15 pt-2 text-sm">
      {policyLinks.map(([to, label]) => <Link key={to} to={to} className="inline-flex min-h-11 items-center text-maroon underline underline-offset-4">{label}</Link>)}
    </nav>}
  </section>;
}

export function PurchasePanel({ title, action, children, sticky = false }) {
  return <section className={`min-w-0 rounded-2xl border border-charcoal/10 bg-white p-4 sm:p-6 ${sticky ? 'lg:sticky lg:top-40 lg:self-start' : ''}`}>
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <h2 className="min-w-0 font-serif text-2xl">{title}</h2>
      {action}
    </header>
    {children}
  </section>;
}

export function PurchasePhoto({ src, className = '' }) {
  return <div className={`relative aspect-[3/4] shrink-0 overflow-hidden rounded-t-[2rem] rounded-b-lg bg-mint/45 ${className}`}>
    {src && <img src={imageUrl(src)} loading="lazy" alt="" className="h-full w-full object-cover" />}
  </div>;
}

export function PurchaseItems({ items }) {
  return <ul className="mt-4 divide-y divide-charcoal/10">
    {items.map((item) => <li key={item.id || item._id || item.variantId} className="flex min-w-0 items-start gap-3 py-3 first:pt-0 [overflow-wrap:anywhere]">
      <PurchasePhoto src={item.image} className="w-11 sm:w-14" />
      <div className="min-w-0 flex-1">
        <p className="break-words font-medium leading-snug">{item.name || item.sku || 'Item'}</p>
        <p className="mt-1 text-sm text-charcoal/75">{[item.color, item.size].filter(Boolean).join(' · ')}</p>
        <p className="text-sm text-charcoal/75">Qty {item.qty}</p>
      </div>
      {Number.isFinite(item.price) && <p className="shrink-0 text-sm font-medium tabular-nums">{purchaseMoney.format(item.price * item.qty)}</p>}
    </li>)}
  </ul>;
}

export function PurchaseHistory({ order }) {
  if (!order.statusHistory?.length) return null;
  return <PurchasePanel title="Order history">
    <PurchaseUpdates entries={order.statusHistory} />
  </PurchasePanel>;
}

export function PurchaseUpdates({ entries }) {
  return <ol className="mt-4 space-y-4 [overflow-wrap:anywhere]">
    {[...entries].reverse().map((entry, index) => <li key={entry.id || entry._id || index}>
      <p className="font-medium">{orderStatusLabel(entry.status)}</p>
      {entry.at && <time dateTime={entry.at} className="text-sm text-charcoal/70">
        {new Date(entry.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
      </time>}
      {entry.note && <p className="text-sm">{entry.note}</p>}
    </li>)}
  </ol>;
}

export function PurchaseTotals({ subtotal, discount = 0, couponCode, shipping, tax, total }) {
  const confirmed = total !== undefined;
  return <dl className="space-y-2 border-t border-charcoal/10 pt-4 text-sm">
    <div className="flex justify-between gap-3"><dt>Subtotal</dt><dd className="tabular-nums">{purchaseMoney.format(subtotal)}</dd></div>
    {discount > 0 && <div className="flex justify-between gap-3 text-maroon">
      <dt className="min-w-0 break-words">Discount{couponCode ? ` (${couponCode})` : ''}</dt>
      <dd className="shrink-0 tabular-nums">−{purchaseMoney.format(discount)}</dd>
    </div>}
    <div className="flex justify-between gap-3"><dt>Shipping</dt><dd>{shipping == null ? 'Calculated before payment' : shipping === 0 ? 'Free' : purchaseMoney.format(shipping)}</dd></div>
    {tax > 0 && <div className="flex justify-between gap-3"><dt>Tax</dt><dd>{purchaseMoney.format(tax)}</dd></div>}
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 rounded-xl bg-mint/40 px-3 py-3 text-base font-semibold">
      <dt>{confirmed ? 'Total' : 'Estimated total'}</dt>
      <dd className="text-lg tabular-nums">{purchaseMoney.format(total ?? subtotal - discount)}</dd>
    </div>
  </dl>;
}

export function DeliveryAddress({ address, as: Container = 'address' }) {
  if (!address) return null;
  return <Container className="block min-w-0 break-words text-sm not-italic leading-relaxed text-charcoal/80">
    <span className="block font-medium text-charcoal">{address.fullName}</span>
    <span className="block">{[address.line1, address.line2].filter(Boolean).join(', ')}</span>
    <span className="block">{[address.city, address.state, address.pincode].filter(Boolean).join(', ')}</span>
    {address.phone && <span className="block">{address.phone}</span>}
  </Container>;
}

export function PurchaseAccount({ user, action }) {
  const details = [['Name', user?.name], ['Email', user?.email], ['Phone', user?.phone]].filter(([, value]) => value);
  if (!details.length) return null;
  return <PurchasePanel title="Account details" action={action}>
    <dl className="mt-3 space-y-1.5">
      {details.map(([label, value]) => <div key={label} className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-baseline gap-3">
        <dt className="text-sm text-charcoal/80">{label}</dt>
        <dd className="break-words font-medium">{value}</dd>
      </div>)}
    </dl>
  </PurchasePanel>;
}
