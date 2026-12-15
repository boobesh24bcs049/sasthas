import { Link } from 'react-router-dom';
import { BRAND_NAME } from '../../config/constants';

const footerLinks = [
  ['/shop', 'Shop all'],
  ['/new-arrivals', 'New arrivals'],
  ['/contact', 'Contact'],
  ['/profile', 'My account'],
];

export function StoreFooter() {
  return <footer className="border-t border-charcoal/10 bg-white px-5 py-9 md:px-12">
    <div className="mx-auto grid max-w-7xl gap-8 sm:grid-cols-[1.2fr_.8fr]">
      <div>
        <Link to="/" className="font-serif text-3xl">{BRAND_NAME}</Link>
        <p className="mt-1 text-xs uppercase tracking-[.2em] text-charcoal/60">Ready to wear</p>
        <p className="mt-4 max-w-md text-sm text-charcoal/75">Considered Indian occasion wear, made for the moments you’ll remember.</p>
      </div>
      <nav aria-label="Footer navigation">
        <h2 className="text-sm font-semibold uppercase tracking-[.14em]">Explore</h2>
        <ul className="mt-3 grid grid-cols-2 gap-x-5 gap-y-2 text-sm">
          {footerLinks.map(([to, label]) => <li key={to}><Link className="inline-flex min-h-11 items-center underline-offset-4 hover:underline" to={to}>{label}</Link></li>)}
        </ul>
      </nav>
    </div>
    <div className="mx-auto mt-7 max-w-7xl border-t border-charcoal/10 pt-4 text-xs text-charcoal/60">© {new Date().getFullYear()} {BRAND_NAME}</div>
  </footer>;
}
