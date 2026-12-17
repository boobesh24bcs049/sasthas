import { Link } from 'react-router-dom';
import { BRAND_NAME } from '../../config/constants';

const linkGroups = [
  { title: 'Explore', links: [['/shop', 'All categories'], ['/new-arrivals', 'New arrivals'], ['/wishlist', 'Wishlist']] },
  { title: 'Customer care', links: [['/contact', 'Contact'], ['/orders', 'My orders'], ['/profile', 'My account']] },
];

export function StoreFooter({ purchaseBar = false }) {
  return <footer className={`bg-charcoal px-5 pt-10 text-white sm:px-8 md:pt-12 lg:px-12 ${purchaseBar ? 'pb-36 md:pb-6' : 'pb-6'}`}>
    <div className="mx-auto max-w-[84rem]">
      <div className="grid grid-cols-2 gap-x-5 gap-y-8 md:grid-cols-[1.5fr_1fr_1fr]">
        <div className="col-span-2 md:col-span-1">
          <Link to="/" className="inline-flex min-h-11 items-center gap-3 font-serif text-3xl">
            <span aria-hidden="true" className="grid size-10 place-items-center rounded-full border border-gold text-gold">S</span>{BRAND_NAME}
          </Link>
          <p className="mt-4 max-w-xs leading-relaxed text-white/80">Indian ready to wear for celebrations with the people you love.</p>
        </div>
        {linkGroups.map((group) => <nav key={group.title} aria-label={group.title}>
          <h2 className="text-base font-semibold">{group.title}</h2>
          <ul className="mt-2 text-sm text-white/80">
            {group.links.map(([to, label]) => <li key={to}><Link to={to} className="inline-flex min-h-11 items-center underline-offset-4 hover:text-white hover:underline">{label}</Link></li>)}
          </ul>
        </nav>)}
      </div>
      <p className="mt-8 border-t border-white/20 pt-5 text-sm text-white/75">© {new Date().getFullYear()} {BRAND_NAME}</p>
    </div>
  </footer>;
}
