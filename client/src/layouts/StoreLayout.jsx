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
  ['/', 'Home'], ['/new-arrivals', 'New arrivals'], ['/contact', 'Contact'],
];

function Wordmark() {
  return <Link to="/" className="inline-flex min-h-11 shrink-0 items-center gap-2.5" aria-label={BRAND_NAME + ' home'}>
    <span aria-hidden="true" className="grid size-9 place-items-center rounded-full border border-gold/80 bg-cream font-serif text-2xl text-maroon sm:size-10">S</span>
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
    <header className={(compactHeader ? '' : 'sticky top-0 z-30 ') + 'border-b border-charcoal/10 bg-white'}>
      <div className={'mx-auto max-w-[90rem] items-center gap-3 px-4 py-3 sm:px-6 lg:px-10 ' + (compactHeader ? 'flex justify-between' : 'grid grid-cols-[1fr_auto] md:grid-cols-[auto_minmax(8rem,1fr)_auto] md:gap-6 lg:gap-10')}>
        <Wordmark />
        {compactHeader ? !isPayment && <Link
          to={isCheckout ? '/cart' : '/shop'}
          state={isCheckout ? location.state : undefined}
          className="inline-flex min-h-11 shrink-0 items-center text-sm font-medium text-maroon underline underline-offset-4"
        >{isCheckout ? 'Back to bag' : 'Back to shop'}</Link> : <>
          <form role="search" className="order-3 col-span-2 flex min-w-0 rounded-full border border-charcoal/15 bg-cream focus-within:border-maroon md:order-none md:col-span-1" onSubmit={submitSearch}>
            <label className="sr-only" htmlFor="store-search">Search the store</label>
            <input id="store-search" type="search" maxLength={100} value={search} onChange={(event) => setSearch(event.target.value)} className="min-h-11 w-full min-w-0 rounded-l-full bg-transparent px-4 text-base outline-none placeholder:text-charcoal/70 focus-visible:ring-0" placeholder="Search sarees, blouses, dresses…" />
            <button type="submit" aria-label="Search" className="grid min-h-11 w-12 shrink-0 place-items-center rounded-full text-maroon hover:bg-peach/30"><StoreIcon name="search" /></button>
          </form>
          <nav className="flex items-center justify-end gap-1 lg:gap-3" aria-label="Customer actions">
            <Link to={accountPath} state={authState} className="hidden min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm hover:bg-cream md:inline-flex"><StoreIcon name="user" /><span className="hidden lg:inline">{accountLabel}</span><span className="sr-only lg:hidden">{accountLabel}</span></Link>
            <Link to="/wishlist" aria-label="Wishlist" className="hidden size-11 place-items-center rounded-lg hover:bg-cream md:grid"><StoreIcon name="heart" /></Link>
            <Link to="/cart" aria-label={'Bag' + (count ? ', ' + count + (count === 1 ? ' item' : ' items') : '')} className="flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm hover:bg-cream"><StoreIcon name="bag" /><span className="hidden sm:inline">Bag</span><BagBadge count={count} /></Link>
          </nav>
        </>}
      </div>
      {!compactHeader && <div className="border-t border-charcoal/10">
        <nav className="mx-auto flex max-w-[90rem] items-center gap-3 px-4 py-1.5 text-sm sm:px-6 md:gap-6 lg:gap-9 lg:px-10" aria-label="Store navigation">
          <CategoryNavigation />
          {primaryLinks.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `min-h-11 shrink-0 items-center border-b-2 ${to === '/new-arrivals' ? 'ml-auto inline-flex md:ml-0' : 'hidden md:inline-flex'} ${isActive ? 'border-maroon font-semibold text-maroon' : 'border-transparent font-medium hover:text-maroon'}`}>{label}</NavLink>)}
          {activeOffer && <Link to="/shop#offers" className="ml-auto hidden min-h-11 shrink-0 items-center font-medium text-maroon underline underline-offset-4 md:inline-flex">Store offer <StoreIcon name="arrow" className="ml-1 size-4" /></Link>}
        </nav>
      </div>}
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
