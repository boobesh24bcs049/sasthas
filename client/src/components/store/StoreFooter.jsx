import { Link } from 'react-router-dom';
import { BRAND_MOTTO, BRAND_NAME } from '../../config/constants';
import { policyLinks } from '../../config/storePolicies';

const linkGroups = [
  { title: 'Shop', links: [['/', 'Home'], ['/shop', 'Shop all'], ['/wishlist', 'Wishlist'], ['/cart', 'Shopping bag']] },
  { title: 'Customer care', links: [['/contact', 'Contact'], ['/orders', 'My orders'], ['/profile', 'My account']] },
  { title: 'Store policies', links: policyLinks },
];

export function StoreFooter({ purchaseBar = false }) {
  return <footer className={`border-t-2 border-gold bg-charcoal px-5 pt-10 text-white sm:px-8 md:pt-12 lg:px-12 ${purchaseBar ? 'pb-36 md:pb-6' : 'pb-6'}`}>
    <div className="mx-auto max-w-[84rem]">
      <div className="grid grid-cols-2 gap-x-6 gap-y-7 md:grid-cols-[1.5fr_1fr_1fr_1fr] lg:gap-x-12">
        <div className="col-span-2 border-b border-white/20 pb-6 md:col-span-1 md:border-0 md:pb-0">
          <Link to="/" className="inline-flex min-h-11 items-center gap-3 font-serif text-3xl">
            <span aria-hidden="true" className="grid size-10 place-items-center rounded-full border border-gold text-gold">S</span>{BRAND_NAME}
          </Link>
          <p className="mt-3 text-sm font-medium uppercase tracking-[.2em] text-gold">{BRAND_MOTTO}</p>
          <p className="mt-3 max-w-xs leading-relaxed text-white/80">Sarees, designer blouses and kids’ dresses.</p>
        </div>
        {linkGroups.map((group) => <nav key={group.title} aria-label={group.title}>
          <h2 className="font-serif text-xl">{group.title}</h2>
          <ul className="mt-2 text-sm text-white/80">
            {group.links.map(([to, label]) => <li key={to}><Link to={to} className="inline-flex min-h-11 items-center underline-offset-4 hover:text-gold hover:underline">{label}</Link></li>)}
          </ul>
        </nav>)}
      </div>
      <p className="mt-7 border-t border-white/20 pt-5 text-sm text-white/75">© {new Date().getFullYear()} {BRAND_NAME}</p>
    </div>
  </footer>;
}
