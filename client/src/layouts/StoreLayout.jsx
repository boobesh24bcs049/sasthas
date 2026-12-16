import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { BRAND_NAME } from '../config/constants';
import { useCart } from '../store/cart';
import { useAuth } from '../store/auth';
import { StoreFooter } from '../components/store/StoreFooter';
import { StoreIcon } from '../components/store/StoreIcon';
import { CategoryNavigation } from '../components/store/CategoryNavigation';
import { storeApi } from '../services/store';
import { useStoreRefresh } from '../hooks/useStoreRefresh';

const primaryLinks = [
  ['/shop', 'Shop all'], ['/new-arrivals', 'New arrivals'], ['/contact', 'Contact'],
];

function Wordmark() {
  return <Link to="/" className="inline-flex min-h-11 shrink-0 items-center gap-2.5" aria-label={BRAND_NAME + ' home'}>
    <span aria-hidden="true" className="hidden size-9 place-items-center rounded-full border border-gold bg-cream font-serif text-2xl italic sm:grid sm:size-10">S</span>
    <span>
      <span className="block font-serif text-[1.65rem] leading-none text-charcoal sm:text-[1.85rem]">{BRAND_NAME}</span>
      <span className="mt-1 block text-[10px] font-medium uppercase tracking-[.2em] text-walnut">Ready to wear</span>
    </span>
  </Link>;
}

function BagBadge({ count }) {
  if (!count) return null;
  return <span key={count} className="cart-count-bump grid h-5 min-w-5 place-items-center rounded-full bg-maroon px-1 text-[11px] leading-none text-white">{count}</span>;
}

export function StoreLayout() {
  const user = useAuth((state) => state.user);
  const ready = useAuth((state) => state.ready);
  const count = useCart((state) => state.items.reduce((sum, item) => sum + item.qty, 0));
  const refreshCart = useCart((state) => state.refresh);
  const subtotal = useCart((state) => state.subtotal);
  const [search, setSearch] = useState('');
  const [offer, setOffer] = useState(null);
  const [revision] = useStoreRefresh();
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthPage = location.pathname === '/login' || location.pathname === '/register';
  const isPayment = location.pathname.startsWith('/payment/');
  const isCheckout = location.pathname === '/checkout' || isPayment;
  const compactHeader = isAuthPage || isCheckout;
  const accountPath = user?.role === 'admin' ? '/admin' : user ? '/profile' : '/login';
  const accountLabel = user?.role === 'admin' ? 'Admin' : user ? 'Account' : 'Sign in';
  const querySearch = new URLSearchParams(location.search).get('search') || '';
  const activeOffer = offer && (offer.minOrderAmount === 0 || subtotal < offer.minOrderAmount) ? offer : null;
  const mobileLinks = [
    ['/', 'Home', 'home'], ['/shop', 'Shop', 'grid'], ['/wishlist', 'Wishlist', 'heart'],
    ['/cart', 'Bag', 'bag'], [accountPath, accountLabel, 'user'],
  ];

  useEffect(() => setSearch(querySearch), [querySearch, location.pathname]);
  useEffect(() => {
    if (!isAuthPage && !ready) useAuth.getState().refresh();
  }, [isAuthPage, ready]);
  useEffect(() => {
    if (compactHeader) return;
    let current = true;
    storeApi.offer()
      .then(({ data }) => { if (current) setOffer(data); })
      .catch(() => { if (current) setOffer(null); });
    return () => { current = false; };
  }, [compactHeader, revision, location.pathname]);
  useEffect(() => {
    if (!ready || isAuthPage || user?.role === 'admin') return;
    const syncBag = () => refreshCart().catch(() => {});
    syncBag();
    window.addEventListener('focus', syncBag);
    return () => window.removeEventListener('focus', syncBag);
  }, [ready, isAuthPage, user?.id, user?.role, refreshCart]);

  const [searchLocation, setSearchLocation] = useState(null);
  const searchOpen = searchLocation === location.key;
  const submitSearch = (event) => {
    event.preventDefault();
    const query = search.trim();
    navigate(query ? '/shop?search=' + encodeURIComponent(query) : '/shop');
  };

  const authState = user ? undefined : { from: location.pathname + location.search };

  return <div
    className={'min-h-[100dvh] bg-cream text-charcoal ' + (compactHeader ? '' : 'pb-[calc(var(--store-mobile-nav-height)+env(safe-area-inset-bottom))] md:pb-0')}
    style={{ '--store-mobile-nav-height': '3.75rem' }}
  >
    <a href="#store-main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-3">Skip to content</a>
    <header className={(compactHeader ? '' : 'sticky top-0 z-30 ') + 'border-b border-charcoal/10 bg-cream'}>
      <div className={'mx-auto max-w-[90rem] items-center justify-between gap-2 px-3 py-3 sm:px-6 lg:px-12 lg:py-4 ' + (compactHeader ? 'flex' : 'grid grid-cols-[1fr_auto_1fr] md:flex')}>
        <Wordmark />
        {compactHeader ? !isPayment && <Link to={isCheckout ? '/cart' : '/shop'} state={isCheckout ? location.state : undefined}
          className="inline-flex min-h-11 shrink-0 items-center text-sm font-medium underline underline-offset-4">
          {isCheckout ? 'Back to bag' : 'Back to shop'}
        </Link> : <>
          <nav className="order-first flex items-center gap-5 text-sm md:order-none lg:gap-9" aria-label="Store navigation">
            <CategoryNavigation />
            {primaryLinks.map(([to, label]) => <NavLink key={to} to={to} end className={({ isActive }) =>
              'hidden min-h-11 items-center border-b-2 font-medium md:inline-flex ' + (isActive ? 'border-gold' : 'border-transparent hover:border-gold/60')}>
              {label}
            </NavLink>)}
          </nav>
          <nav className="flex items-center justify-end gap-2" aria-label="Customer actions">
            <button aria-label="Search" aria-expanded={searchOpen} aria-controls="catalog-search"
              className="grid size-11 place-items-center rounded-full hover:bg-mint/50" onClick={() => setSearchLocation(searchOpen ? null : location.key)}>
              <StoreIcon name="search" className="size-[22px]" />
            </button>
            <Link to={accountPath} state={authState} className="hidden size-11 place-items-center rounded-full hover:bg-mint/50 md:grid" aria-label={accountLabel}><StoreIcon name="user" /></Link>
            <Link to="/wishlist" aria-label="Wishlist" className="hidden size-11 place-items-center rounded-full hover:bg-mint/50 md:grid"><StoreIcon name="heart" /></Link>
            <Link to="/cart" aria-label={'Bag' + (count ? ', ' + count + (count === 1 ? ' item' : ' items') : '')}
              className="relative grid size-11 place-items-center rounded-full hover:bg-mint/50">
              <StoreIcon name="bag" className="size-[22px]" />
              <span className="absolute -right-0.5 top-0"><BagBadge count={count} /></span>
            </Link>
          </nav>
        </>}
      </div>
      {!compactHeader && searchOpen && <form role="search" id="catalog-search"
        className="mx-auto flex max-w-2xl items-center gap-2 px-4 pb-4" onSubmit={submitSearch}
        onKeyDown={(event) => { if (event.key === 'Escape') setSearchLocation(null); }}>
        <input type="search" autoFocus maxLength={100} aria-label="Search the store" value={search}
          onChange={(event) => setSearch(event.target.value)} className="min-h-11 min-w-0 flex-1 rounded-full border border-charcoal/20 bg-white px-4"
          placeholder="Search sarees, blouses, dresses…" />
        <button type="submit" className="rounded-full bg-gold px-5 font-medium">Search</button>
      </form>}
    </header>

    <main id="store-main" tabIndex={-1} className="mx-auto max-w-[90rem]"><Outlet context={activeOffer} /></main>
    {!isAuthPage && <StoreFooter />}
    {!compactHeader && <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-charcoal/10 bg-white pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Mobile navigation">
      <div className="grid h-[var(--store-mobile-nav-height)] grid-cols-5">
        {mobileLinks.map(([to, label, icon]) => <NavLink key={icon} to={to} end={to === '/'} state={icon === 'user' ? authState : undefined} className={({ isActive }) => 'relative flex min-w-0 flex-col items-center justify-center gap-1 border-t-2 text-[11px] ' + (isActive || (icon === 'grid' && (location.pathname.startsWith('/category/') || location.pathname === '/new-arrivals')) ? 'border-maroon bg-peach/20 font-semibold text-maroon' : 'border-transparent text-charcoal/80')}>
          <span className="relative"><StoreIcon name={icon} />
            {icon === 'bag' && count > 0 && <span className="absolute -right-4 -top-2"><BagBadge count={count} /></span>}
          </span>
          <span>{label}</span>
        </NavLink>)}
      </div>
    </nav>}
  </div>;
}
