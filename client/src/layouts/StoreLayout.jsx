import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { BRAND_MOTTO, BRAND_NAME } from '../config/constants';
import { useCart, watchGuestCart } from '../store/cart';
import { useAuth } from '../store/auth';
import { StoreFooter } from '../components/store/StoreFooter';
import { StoreIcon } from '../components/store/StoreIcon';
import { CategoryNavigation } from '../components/store/CategoryNavigation';
import { storeApi } from '../services/store';
import { useStoreRefresh } from '../hooks/useStoreRefresh';

const primaryLinks = [
  ['/', 'Home'], ['/shop', 'Shop all'], ['/contact', 'Contact'],
];

const headerWidth = 'mx-auto max-w-[90rem] px-3 sm:px-6 lg:px-12';
const navFeedback = 'motion-safe:transition-colors hover:bg-blush/55 hover:text-maroon focus-visible:bg-blush/55 focus-visible:text-maroon active:bg-peach/75';
const actionLink = `min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full px-2 text-sm font-medium aria-[current=page]:bg-blush/40 aria-[current=page]:text-maroon lg:px-3 ${navFeedback}`;

function Wordmark() {
  return <Link to="/" className="inline-flex min-h-11 shrink-0 items-center gap-2.5" aria-label={BRAND_NAME + ' home'}>
    <span aria-hidden="true" className="hidden size-9 place-items-center rounded-full border border-gold bg-cream font-serif text-2xl italic sm:grid sm:size-10">S</span>
    <span>
      <span className="block font-serif text-[1.65rem] leading-none text-charcoal sm:text-[1.85rem]">{BRAND_NAME}</span>
      <span className="mt-1 block text-[10px] font-medium uppercase tracking-[.2em] text-walnut">{BRAND_MOTTO}</span>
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
  const sessionError = useAuth((state) => state.sessionError);
  const count = useCart((state) => state.items.reduce((sum, item) => sum + item.qty, 0));
  const refreshCart = useCart((state) => state.refresh);
  const [search, setSearch] = useState('');
  const [searchLocation, setSearchLocation] = useState(null);
  const [offer, setOffer] = useState(null);
  const main = useRef(null);
  const searchForm = useRef(null);
  const searchField = useRef(null);
  const searchToggle = useRef(null);
  const submittedSearch = useRef(false);
  const [revision] = useStoreRefresh();
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname.replace(/\/+$/, '') || '/';
  const isAuthPage = path === '/login' || path === '/register';
  const isPayment = path.startsWith('/payment/');
  const isCheckout = path === '/checkout' || isPayment;
  const isCatalog = path === '/shop' || path.startsWith('/category/');
  const isProduct = path.startsWith('/product/');
  const shopSection = isCatalog || isProduct || path === '/new-arrivals';
  const showOffer = path === '/' || isCatalog || path === '/cart' || path === '/checkout';
  const isAccount = path === '/profile' || path === '/orders' || path.startsWith('/orders/') || path.startsWith('/order-success/');
  const compactHeader = isAuthPage || isCheckout;
  const accountPath = user?.role === 'admin' ? '/admin' : user ? '/profile' : '/login';
  const accountLabel = user?.role === 'admin' ? 'Admin' : user ? 'Account' : 'Sign in';
  const querySearch = isCatalog ? new URLSearchParams(location.search).get('search')?.trim().slice(0, 100) || '' : '';
  const bagLabel = 'Bag' + (count ? ', ' + count + (count === 1 ? ' item' : ' items') : '');
  const mobileLinks = [
    ['/', 'Home', 'home'], ['/shop', 'Shop all', 'grid'], ['/wishlist', 'Wishlist', 'heart'],
    ['/cart', 'Bag', 'bag'], [accountPath, accountLabel, 'user'],
  ];

  useEffect(watchGuestCart, []);
  useEffect(() => {
    setSearch(querySearch);
    setSearchLocation(null);
    if (submittedSearch.current) {
      submittedSearch.current = false;
      main.current?.focus({ preventScroll: true });
    }
  }, [querySearch, location.key]);
  useEffect(() => {
    if (!showOffer) return;
    let current = true;
    storeApi.offer()
      .then(({ data }) => { if (current) setOffer(data); })
      .catch(() => { if (current) setOffer(null); });
    return () => { current = false; };
  }, [showOffer, revision, path]);
  useEffect(() => {
    if (!ready || isAuthPage || user?.role === 'admin') return;
    const syncBag = () => refreshCart().catch(() => {});
    syncBag();
    window.addEventListener('focus', syncBag);
    return () => window.removeEventListener('focus', syncBag);
  }, [ready, isAuthPage, user?.id, user?.role, refreshCart]);

  const searchOpen = searchLocation === location.key;
  useEffect(() => {
    if (!searchOpen) return;
    searchField.current?.focus();
    const dismissOutside = (event) => {
      // Clearing the input can remove its button before the click reaches document.
      const path = event.composedPath();
      if (!path.includes(searchForm.current) && !path.includes(searchToggle.current)) setSearchLocation(null);
    };
    document.addEventListener('click', dismissOutside);
    return () => document.removeEventListener('click', dismissOutside);
  }, [searchOpen]);

  const submitSearch = (event) => {
    event.preventDefault();
    const query = search.trim();
    submittedSearch.current = true;
    navigate(query ? '/shop?search=' + encodeURIComponent(query) : '/shop');
  };

  const authState = user ? undefined : { from: location.pathname + location.search + location.hash };
  const bagState = path === '/' && location.state?.couponCode ? { couponCode: location.state.couponCode } : undefined;
  const mobileSection = shopSection ? '/shop' : isAccount ? '/profile' : path;

  return <div
    className={'flex min-h-[100dvh] flex-col bg-cream text-charcoal ' + (compactHeader ? '' : 'pb-[calc(var(--store-mobile-nav-height)+env(safe-area-inset-bottom))] md:pb-0')}
    style={{ '--store-mobile-nav-height': '3.75rem' }}
  >
    <a href="#store-main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-3">Skip to content</a>
    <header className={(compactHeader ? '' : 'sticky top-0 z-30 ') + 'border-b border-charcoal/10 bg-cream'}>
      {compactHeader ? (
        <div className={`${headerWidth} flex items-center justify-between gap-2 py-3 lg:py-4`}>
          <Wordmark />
          {isAuthPage && <Link to="/shop"
            className="inline-flex min-h-11 shrink-0 items-center text-sm font-medium underline underline-offset-4">
            Back to shop
          </Link>}
        </div>
      ) : (
        <div className={`${headerWidth} grid grid-cols-[1fr_auto_1fr] items-center gap-x-2 py-2 md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-x-6 md:pb-0 md:pt-3 lg:gap-x-10`}>
          <div className="col-start-2 row-start-1 md:col-start-1"><Wordmark /></div>
          <form
            ref={searchForm}
            role="search"
            aria-label="Product search"
            id="catalog-search"
            className={`${searchOpen ? 'flex' : 'hidden'} col-span-3 row-start-2 mt-2 min-w-0 items-center gap-2 rounded-full border border-charcoal/20 bg-white p-1 pl-3 focus-within:border-walnut md:col-span-1 md:col-start-2 md:row-start-1 md:mt-0 md:flex md:w-full md:max-w-lg md:justify-self-center md:pl-4`}
            onSubmit={submitSearch}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && searchOpen) {
                event.preventDefault();
                setSearchLocation(null);
                searchToggle.current?.focus();
              }
            }}
          >
            <StoreIcon name="search" className="size-5 shrink-0 text-walnut" />
            <input ref={searchField} type="search" maxLength={100} aria-label="Search the store" value={search}
              onChange={(event) => setSearch(event.target.value)} className="min-h-11 min-w-0 flex-1 rounded-lg bg-transparent text-base placeholder:text-charcoal/70 [&::-webkit-search-cancel-button]:hidden"
              placeholder="Search for product" />
            {!!search && <button type="button" aria-label="Clear search" className="grid size-11 shrink-0 place-items-center rounded-full text-charcoal/75 hover:bg-cream"
              onClick={() => { setSearch(''); searchField.current?.focus(); }}>
              <StoreIcon name="close" className="size-4" />
            </button>}
            <button type="submit" aria-label="Submit search" className="min-h-11 shrink-0 rounded-full bg-mint/70 px-3 text-sm font-medium hover:bg-mint sm:px-4">
              Search
            </button>
          </form>
          <nav className="col-start-3 row-start-1 flex items-center justify-end gap-0 sm:gap-2" aria-label="Customer actions">
            <button ref={searchToggle} type="button" aria-label="Search" aria-expanded={searchOpen} aria-controls="catalog-search"
              className={`${actionLink} inline-flex md:hidden`} onClick={() => setSearchLocation(searchOpen ? null : location.key)}>
              <StoreIcon name="search" className="size-[22px]" />
            </button>
            <NavLink to="/wishlist" aria-label="Wishlist" className={`${actionLink} hidden md:inline-flex`}>
              <StoreIcon name="heart" /><span className="hidden lg:inline">Wishlist</span>
            </NavLink>
            <NavLink to="/cart" aria-label={bagLabel} state={bagState}
              className={`${actionLink} inline-flex`}>
              <span className="relative"><StoreIcon name="bag" className="size-[22px]" />
                {count > 0 && <span className="absolute -right-2 -top-2"><BagBadge count={count} /></span>}
              </span>
              <span className="hidden lg:inline">Bag</span>
            </NavLink>
            <Link to={accountPath} state={authState} aria-label={accountLabel} aria-current={isAccount ? 'page' : undefined} className={`${actionLink} hidden md:inline-flex`}>
              <StoreIcon name="user" /><span className="hidden lg:inline">{accountLabel}</span>
            </Link>
          </nav>
          <nav className="col-start-1 row-start-1 flex items-center text-sm md:col-span-3 md:row-start-2 md:mt-3 md:gap-2 md:border-t md:border-charcoal/10 md:py-2 lg:gap-3" aria-label="Store navigation">
            <CategoryNavigation primaryLinks={primaryLinks} shopSection={shopSection} />
            {primaryLinks.map(([to, label]) => {
              const current = to === '/shop' ? shopSection : path === to;
              return <Link key={to} to={to} aria-current={current ? 'page' : undefined}
                className={`hidden min-h-11 items-center rounded-full border px-4 font-medium md:inline-flex lg:px-5 ${navFeedback} ${current
                  ? 'border-gold bg-blush/40 text-maroon' : 'border-transparent'}`}>
                {label}
              </Link>;
            })}
          </nav>
        </div>
      )}
    </header>

    <main ref={main} id="store-main" tabIndex={-1} className="mx-auto w-full min-w-0 max-w-[90rem] flex-1 scroll-mt-16 md:scroll-mt-36">
      {sessionError && <div role="alert" className="flex flex-wrap items-center justify-center gap-2 bg-blush/40 px-4 py-2 text-center text-maroon">
        {sessionError}
        <button type="button" className="px-2 font-medium underline" onClick={useAuth.getState().refresh}>Try again</button>
      </div>}
      <Outlet context={offer} />
    </main>
    {!isAuthPage && <StoreFooter purchaseBar={isProduct} />}
    {!compactHeader && <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-charcoal/10 bg-white pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Mobile navigation">
      <div className="grid h-[var(--store-mobile-nav-height)] grid-cols-5">
        {mobileLinks.map(([to, label, icon]) => <Link key={icon} to={to}
          state={icon === 'bag' ? bagState : icon === 'user' ? authState : undefined}
          aria-label={icon === 'bag' ? bagLabel : label}
          aria-current={mobileSection === to ? 'page' : undefined}
          className={`relative flex min-w-0 flex-col items-center justify-center gap-1 border-t-2 border-transparent px-0.5 text-center text-xs leading-tight text-charcoal/80 focus-visible:ring-inset aria-[current=page]:border-maroon aria-[current=page]:bg-blush/40 aria-[current=page]:font-semibold aria-[current=page]:text-maroon ${navFeedback}`}>
          <span className="relative"><StoreIcon name={icon} />
            {icon === 'bag' && count > 0 && <span className="absolute -right-4 -top-2"><BagBadge count={count} /></span>}
          </span>
          <span>{label}</span>
        </Link>)}
      </div>
    </nav>}
  </div>;
}
