import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { StoreIcon } from '../components/store/StoreIcon';
import { BRAND_NAME } from '../config/constants';
import { useAuth } from '../store/auth';

const links = [
  ['/admin', 'Dashboard'], ['/admin/products', 'Products'], ['/admin/categories', 'Collections'],
  ['/admin/coupons', 'Coupons'], ['/admin/orders', 'Orders'], ['/admin/shipping', 'Shipping'], ['/admin/customers', 'Customers'],
];

export function AdminLayout() {
  const drawer = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const logout = useAuth((state) => state.logout);
  const user = useAuth((state) => state.user);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const page = links.find(([to]) => to !== '/admin' && pathname.startsWith(to))?.[1] || 'Dashboard';

  const closeMenu = () => drawer.current?.close();

  useEffect(() => { closeMenu(); }, [pathname]);
  useEffect(() => {
    const desktop = matchMedia('(min-width: 1024px)');
    desktop.addEventListener('change', closeMenu);
    return () => desktop.removeEventListener('change', closeMenu);
  }, []);
  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [menuOpen]);

  function openMenu() {
    drawer.current.showModal();
    setMenuOpen(true);
  }

  async function signOut() {
    setBusy(true);
    setError('');
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (reason) {
      setError(reason.message);
      setBusy(false);
    }
  }

  const navigation = <div className="flex min-h-full flex-col gap-6 p-5 text-white">
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className="grid size-11 place-items-center rounded-full border border-gold font-serif text-2xl">S</span>
      <span className="font-serif text-2xl">{BRAND_NAME}</span>
      <button className="ml-auto size-11 rounded-full border border-white/30 text-xl lg:hidden" aria-label="Close menu" onClick={closeMenu}>×</button>
    </div>
    <nav aria-label="Administration" className="space-y-2">
      {links.map(([to, label]) => <NavLink key={to} to={to} end={to === '/admin'}
        onClick={closeMenu}
        className={({ isActive }) => 'block rounded-xl px-4 py-3 ' + (isActive ? 'bg-gold text-charcoal' : 'hover:bg-white/10')}>
        {label}
      </NavLink>)}
    </nav>
    <div className="mt-auto space-y-2 border-t border-white/20 pt-4 pb-[env(safe-area-inset-bottom)]">
      <Link to="/" onClick={closeMenu} className="flex min-h-11 items-center justify-between gap-3 rounded-xl px-4 hover:bg-white/10">
        View storefront <StoreIcon name="arrow" className="size-4" />
      </Link>
      {error && <p role="alert" className="mb-2">{error}</p>}
      <button disabled={busy} onClick={signOut} className="w-full rounded-full border border-white/30 px-4 py-2">
        {busy ? 'Signing out…' : 'Sign out'}
      </button>
    </div>
  </div>;

  return <div className="min-h-[100dvh] bg-cream text-charcoal [&_input]:accent-gold">
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 overflow-y-auto bg-charcoal lg:block">{navigation}</aside>
    <dialog id="admin-menu" ref={drawer} aria-label="Admin menu" onClose={() => setMenuOpen(false)}
      className="fixed inset-y-0 left-0 m-0 h-[100dvh] max-h-none w-72 overflow-y-auto overscroll-contain bg-charcoal p-0 backdrop:bg-charcoal/60"
      onClick={(event) => { if (event.target === drawer.current) closeMenu(); }}>{navigation}</dialog>
    <main className="min-h-[100dvh] pb-8 lg:ml-64">
      <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-charcoal/10 bg-cream px-4 md:px-8">
        <button className="grid size-11 shrink-0 place-items-center rounded-full border border-charcoal/15 lg:hidden"
          aria-label="Open menu" aria-haspopup="dialog" aria-controls="admin-menu" aria-expanded={menuOpen} onClick={openMenu}>
          <StoreIcon name="list" />
        </button>
        <p className="font-medium">{page}</p>
        <span className="ml-auto truncate text-sm">{user?.name || BRAND_NAME}</span>
      </header>
      <div className="mx-auto max-w-7xl p-4 [overflow-wrap:anywhere] md:p-8"><Outlet /></div>
    </main>
  </div>;
}
