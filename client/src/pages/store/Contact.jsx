import { Link } from 'react-router-dom';
import { BRAND_NAME } from '../../config/constants';

const email = import.meta.env.VITE_SUPPORT_EMAIL?.trim();
const phone = import.meta.env.VITE_SUPPORT_PHONE?.trim();
const contacts = [
  email && { label: 'Email', value: email, href: `mailto:${email}` },
  phone && { label: 'Phone', value: phone, href: `tel:${phone.replace(/[^\d+]/g, '')}` },
].filter(Boolean);

export function Contact() {
  return <section className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
    <p className="text-sm uppercase tracking-[.18em] text-walnut">Customer care</p>
    <h1 className="mt-2 font-serif text-4xl sm:text-5xl">Contact {BRAND_NAME}</h1>
    {contacts.length ? <>
      <p className="mt-4 text-charcoal/75">For help with a purchase, please include your order number.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {contacts.map(({ label, value, href }) => <article key={label} className="rounded-2xl border border-charcoal/10 bg-white p-5">
          <h2 className="font-serif text-2xl">{label}</h2>
          <a href={href} className="mt-1 inline-flex min-h-11 items-center text-maroon underline underline-offset-4 [overflow-wrap:anywhere]">{value}</a>
        </article>)}
      </div>
    </> : <p className="mt-4 text-charcoal">You can manage your account and orders from the store.</p>}
    <div className="mt-6 rounded-2xl border border-charcoal/10 bg-white p-5">
      <h2 className="font-serif text-2xl">Help with an order</h2>
      <p className="mt-2 text-charcoal/75">Check your order status, cancel a placed or confirmed order, or request an eligible return.</p>
      <Link to="/orders" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-gold px-5 font-medium">View my orders</Link>
      <Link to="/returns" className="mt-3 flex min-h-11 w-fit items-center text-maroon underline underline-offset-4">Returns and refunds</Link>
    </div>
    <div id="account-help" className="mt-6 scroll-mt-40 rounded-2xl border border-charcoal/10 bg-white p-5">
      <h2 className="font-serif text-2xl">Help signing in</h2>
      <p className="mt-2 text-charcoal">Password reset by SMS is unavailable. If you’re signed in on another device and know your current password, you can change it from your account.</p>
      {contacts.length > 0 && <p className="mt-2 text-charcoal">If you’re locked out, reach out using the contact details above. Keep your password private.</p>}
    </div>
  </section>;
}
