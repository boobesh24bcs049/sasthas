import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { storeApi } from '../../services/store';
import { useAuth } from '../../store/auth';
import { useCart } from '../../store/cart';
import { CatalogImage, isOnSale, ProductPrice, productImagesForColor } from './CatalogMedia';
import { ProductOptions, useProductOptions } from './ProductOptions';
import { ShopDialog } from './ShopDialog';
import { StoreIcon } from './StoreIcon';

export function ProductCard({ product }) {
  const id = product.id || product._id;
  const detail = `/product/${product.slug || id}`;
  const options = useProductOptions(product);
  const photo = productImagesForColor(product, options.defaultColor, options.defaultColor)[0];
  const quickAddPhoto = productImagesForColor(product, options.group?.color, options.defaultColor)[0];
  const user = useAuth((state) => state.user);
  const ready = useAuth((state) => state.ready);
  const saved = Boolean(user?.wishlist?.includes(id));
  const addItem = useCart((state) => state.addItem);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [added, setAdded] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const inFlight = useRef(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!added) return undefined;
    const timeout = window.setTimeout(() => setAdded(false), 2200);
    return () => window.clearTimeout(timeout);
  }, [added]);

  async function run(action) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try { await action(); }
    catch (reason) { setError(reason.message); }
    finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function toggleSaved() {
    if (!user) {
      navigate('/login', { state: { from: location.pathname + location.search } });
      return;
    }
    run(() => saved ? storeApi.removeWishlist(id) : storeApi.addWishlist(id));
  }

  function addSelectedVariant() {
    if (!options.selected) return;
    run(async () => {
      await addItem(id, options.selected._id);
      setAdded(true);
      setSheetOpen(false);
    });
  }

  function openQuickAdd() {
    options.reset();
    setError('');
    setSheetOpen(true);
  }

  return <article className="group min-w-0">
    <div className="relative">
      <Link to={detail} aria-label={product.name} className="block overflow-hidden rounded-xl bg-[#f0e9de]">
        <div className="aspect-[4/5] transition-transform motion-safe:group-hover:scale-[1.025]">
          <CatalogImage image={photo} alt={product.name} sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw" />
        </div>
      </Link>
      {isOnSale(product) && <span className="pointer-events-none absolute left-2 top-2 rounded-md bg-maroon px-2 py-1 text-xs font-semibold text-white">Sale</span>}
      <button
        type="button"
        aria-label={`${saved ? 'Remove from wishlist' : 'Save to wishlist'} · ${product.name}`}
        aria-pressed={saved}
        disabled={!ready || busy}
        onClick={toggleSaved}
        className={`absolute right-2 top-2 grid size-11 place-items-center rounded-full border border-charcoal/10 shadow-sm transition-colors disabled:opacity-60 ${saved ? 'bg-blush text-maroon' : 'bg-white text-charcoal hover:bg-blush/60'}`}
      ><StoreIcon name="heart" className={saved ? 'size-5 fill-current' : 'size-5'} /></button>
    </div>
    <div className="pb-1 pt-3">
      {product.category?.name && <p className="mb-1 text-xs font-medium text-walnut">{product.category.name}</p>}
      <h3 className="break-words font-medium leading-snug"><Link to={detail} className="underline-offset-4 hover:underline">{product.name}</Link></h3>
      <ProductPrice product={product} className="mt-1 text-sm sm:text-base" />
      {options.groups.length > 1 && <p className="mt-1 text-xs text-charcoal/75">{options.groups.length} colours</p>}
      <div className="pt-3">
        {options.hasStock
          ? <button
            type="button"
            disabled={!ready || busy}
            onClick={openQuickAdd}
            className={`min-h-11 w-full rounded-lg border px-2 py-1 text-sm font-medium transition-colors disabled:opacity-60 ${added ? 'border-mint bg-mint' : 'border-charcoal/20 bg-white hover:border-charcoal hover:bg-cream'}`}
          >{added ? 'Added to bag' : 'Quick add'}</button>
          : <p className="flex min-h-11 items-center text-sm font-medium text-maroon">Sold out</p>}
        {added && <p className="sr-only" role="status">{product.name} was added to your bag.</p>}
        {error && !sheetOpen && <p role="alert" className="mt-2 text-sm text-maroon">{error}</p>}
      </div>
    </div>
    {sheetOpen && <ShopDialog title="Quick add" onClose={() => setSheetOpen(false)}>
      <div className="mb-5 flex items-start gap-3">
        <div className="aspect-[4/5] w-16 shrink-0 overflow-hidden rounded-lg bg-[#f0e9de]"><CatalogImage image={quickAddPhoto} alt={product.name} sizes="64px" /></div>
        <div className="min-w-0">
          <Link to={detail} onClick={() => setSheetOpen(false)} className="break-words font-medium underline underline-offset-4">{product.name}</Link>
          <ProductPrice product={product} className="mt-1" />
        </div>
      </div>
      <ProductOptions options={options} disabled={busy} />
      {error && <p role="alert" className="mt-3 text-sm text-maroon">{error}</p>}
      <button type="button" disabled={!options.selected || busy} onClick={addSelectedVariant} className="mt-5 min-h-12 w-full rounded-lg bg-maroon px-4 font-semibold text-white hover:bg-charcoal disabled:opacity-50">
        {busy ? 'Adding…' : options.selected ? 'Add to bag' : options.availableCount ? 'Select a size' : 'Sold out'}
      </button>
    </ShopDialog>}
  </article>;
}
