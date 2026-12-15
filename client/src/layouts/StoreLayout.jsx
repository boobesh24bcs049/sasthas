import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { BRAND_NAME } from '../config/constants';
import { useCart } from '../store/cart';
import { useAuth } from '../store/auth';
import { StoreFooter } from '../components/store/StoreFooter';

const links = [['/', 'Home'], ['/shop', 'Shop'], ['/wishlist', 'Wishlist'], ['/cart', 'Cart'], ['/profile', 'Profile']];

export function StoreLayout() {
  const count = useCart((state) => state.items.reduce((sum, item) => sum + item.qty, 0));
  const user = useAuth((state) => state.user);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthPage = location.pathname === '/login' || location.pathname === '/register';

  const showOffer = useCart((cart) => cart.subtotal < 999);
  const querySearch = new URLSearchParams(location.search).get('search') || '';
  useEffect(() => setSearch(querySearch), [querySearch, location.pathname]);
  useEffect(() => {
    if (!isAuthPage && !useAuth.getState().ready) useAuth.getState().refresh();
  }, [isAuthPage]);

  const submitSearch = (event) => {
    event.preventDefault();
    const query = search.trim();
    navigate(query ? `/shop?search=${encodeURIComponent(query)}` : '/shop');
  };

  return <div className={`min-h-[100dvh] bg-cream text-charcoal ${isAuthPage ? '' : 'pb-20 md:pb-0'}`}>
    {!isAuthPage && <div className="hidden border-b border-white/15 bg-charcoal px-8 py-2 text-xs text-white/80 md:block">
      <div className="mx-auto flex max-w-7xl items-center justify-between"><span>Curated Indian occasion wear, delivered with care.</span><span>Secure checkout · Pan-India shipping</span></div>
    </div>}
    <header className={`${isAuthPage ? 'border-b border-charcoal/10 bg-cream px-4 py-4 md:px-8' : 'sticky top-0 z-30 border-b border-charcoal/10 bg-cream/95 px-4 py-3 backdrop-blur md:px-8 md:py-4'}`}>
      <div className={`mx-auto items-center gap-3 ${isAuthPage ? 'flex max-w-5xl justify-between' : 'grid max-w-7xl grid-cols-[1fr_auto] md:grid-cols-[auto_minmax(240px,1fr)_auto] md:gap-8'}`}>
        <Link to="/" className="flex min-h-11 items-center gap-2 font-serif text-2xl leading-none" aria-label={`${BRAND_NAME} home`}>
          <span className="grid size-10 place-items-center rounded-full border border-gold bg-white text-gold">S</span>
          <span>{BRAND_NAME}<small className="mt-0.5 block font-sans text-[10px] uppercase tracking-[.19em] text-charcoal/60">Ready to wear</small></span>
        </Link>
        {isAuthPage ? <Link to="/shop" className="inline-flex min-h-11 items-center rounded-full border border-charcoal/15 bg-white px-4 text-sm font-medium hover:bg-mint/40">Back to shop</Link> : <><form className="order-3 col-span-2 flex min-w-0 md:order-none md:col-span-1" onSubmit={submitSearch}>
          <label className="sr-only" htmlFor="store-search">Search the collection</label>
          <input id="store-search" value={search} onChange={(event) => setSearch(event.target.value)} className="min-h-11 min-w-0 w-full rounded-l-full border border-charcoal/15 bg-white px-5 text-base outline-none placeholder:text-charcoal placeholder:opacity-100 focus:border-gold" placeholder="Search blouses, sarees, kids' dresses…" />
          <button type="submit" className="min-h-11 rounded-r-full border border-l-0 border-charcoal/15 bg-mint px-4 font-medium hover:bg-mint/75" aria-label="Search">Search</button>
        </form>
        <nav className="flex items-center justify-end gap-3 text-sm md:gap-5" aria-label="Customer actions">
          <Link to="/wishlist" className="hidden min-h-11 items-center hover:text-walnut sm:inline-flex">Wishlist</Link>
          <Link to="/cart" className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap font-medium hover:text-walnut"><span aria-hidden="true">Bag</span>{count > 0 && <span key={`desktop-${count}`} className="cart-count-bump grid size-5 place-items-center rounded-full bg-maroon text-xs text-white">{count}</span>}</Link>
          {user ? <Link to={user.role === 'admin' ? '/admin' : '/profile'} className="hidden min-h-11 items-center hover:text-walnut md:inline-flex">{user.role === 'admin' ? 'Admin portal' : 'My account'}</Link> : <Link to="/login" className="hidden min-h-11 items-center hover:text-walnut md:inline-flex">Log in</Link>}
        </nav>
        </>}
      </div>
      {!isAuthPage && <nav className="mx-auto mt-3 hidden max-w-7xl items-center gap-7 border-t border-charcoal/10 pt-3 text-sm font-medium md:flex" aria-label="Shop navigation">
        <NavLink to="/" end className={({ isActive }) => isActive ? 'border-b-2 border-walnut pb-1 font-semibold text-walnut' : 'hover:text-walnut'}>Home</NavLink>
        <NavLink to="/new-arrivals" className={({ isActive }) => isActive ? 'border-b-2 border-walnut pb-1 font-semibold text-walnut' : 'hover:text-walnut'}>New arrivals</NavLink>
        <NavLink to="/shop" className={({ isActive }) => isActive ? 'border-b-2 border-walnut pb-1 font-semibold text-walnut' : 'hover:text-walnut'}>All collections</NavLink>
        <NavLink to="/contact" className={({ isActive }) => isActive ? 'border-b-2 border-walnut pb-1 font-semibold text-walnut' : 'hover:text-walnut'}>Contact</NavLink>
        {showOffer && <Link to="/shop#offers" className="ml-auto rounded-full border border-gold/70 px-4 py-2 text-xs uppercase tracking-[.14em] hover:bg-gold/15">Offers</Link>}
      </nav>}
      {!isAuthPage && <nav className="-mx-4 mt-3 flex gap-2 overflow-x-auto border-t border-charcoal/10 px-4 pt-3 pb-1 text-sm font-medium md:hidden" aria-label="Mobile shop navigation">
        <NavLink to="/new-arrivals" className={({ isActive }) => `inline-flex min-h-11 shrink-0 items-center rounded-full border border-charcoal/15 px-4 ${isActive ? 'bg-mint font-semibold underline underline-offset-4' : 'bg-white'}`}>New arrivals</NavLink>
        <Link to="/shop" className="shrink-0 rounded-full border border-charcoal/15 bg-white px-4 py-2">All collections</Link>
        <NavLink to="/contact" className={({ isActive }) => `inline-flex min-h-11 shrink-0 items-center rounded-full border border-charcoal/15 px-4 ${isActive ? 'bg-mint font-semibold underline underline-offset-4' : 'bg-white'}`}>Contact</NavLink>
      </nav>}
    </header>
    <main className="mx-auto max-w-7xl"><Outlet /></main>
    {!isAuthPage && <StoreFooter />}
    {!isAuthPage && <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-charcoal/10 bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] pt-1 backdrop-blur md:hidden" aria-label="Mobile navigation">
      {links.map(([to, label]) => <NavLink key={to} end={to === '/'} to={to} className={({ isActive }) => `relative flex min-h-14 flex-1 flex-col items-center justify-center text-xs ${isActive ? 'text-walnut' : 'text-charcoal/65'}`}>{label}{label === 'Cart' && count > 0 && <span key={`mobile-${count}`} className="cart-count-bump absolute right-[27%] top-1 grid size-4 place-items-center rounded-full bg-maroon text-[10px] text-white">{count}</span>}</NavLink>)}
    </nav>}
  </div>;
}
