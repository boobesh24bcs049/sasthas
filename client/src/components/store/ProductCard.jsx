import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { INR } from '../../config/constants';
import { storeApi } from '../../services/store';
import { useAuth } from '../../store/auth';
import { useCart } from '../../store/cart';

export function ProductCard({ product }) {
  const id = product.id || product._id;
  const detail = `/product/${product.slug || id}`;
  const photo = product.images?.[0];
  const onSale = product.salePrice != null && product.salePrice < product.price;
  const user = useAuth((state) => state.user);
  const ready = useAuth((state) => state.ready);
  const saved = Boolean(user?.wishlist?.includes(id));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [added, setAdded] = useState(false);
  const [heartPop, setHeartPop] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [variantId, setVariantId] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [imageLoaded, setImageLoaded] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const addLocal = useCart((state) => state.addLocal);
  const loadServer = useCart((state) => state.loadServer);
  const activeVariants = (product.variants || []).filter((variant) => variant.isActive);
  const variants = activeVariants.filter((variant) => variant.stock > 0);
  const colorOptions = [...new Set(activeVariants.map((variant) => variant.color))];
  const defaultColor = colorOptions.includes(product.defaultColor) ? product.defaultColor : colorOptions[0];
  const orderedColors = [defaultColor, ...colorOptions.filter((color) => color !== defaultColor)];
  const colorVariants = activeVariants.filter((variant) => variant.color === selectedColor);

  useEffect(() => setImageLoaded(false), [photo?.url]);

  useEffect(() => {
    if (!sheetOpen) return undefined;
    const closeOnEscape = (event) => event.key === 'Escape' && setSheetOpen(false);
    document.addEventListener('keydown', closeOnEscape);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', closeOnEscape);
      document.body.style.overflow = previousOverflow;
    };
  }, [sheetOpen]);

  async function toggleSaved() {
    if (!user) {
      navigate('/login', { state: { from: location.pathname + location.search } });
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (saved) await storeApi.removeWishlist(id);
      else await storeApi.addWishlist(id);
      if (!saved) {
        setHeartPop(true);
        window.setTimeout(() => setHeartPop(false), 350);
      }
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  }

  async function addSelectedVariant() {
    const variant = activeVariants.find((item) => item._id === variantId);
    if (!variant) return;
    setBusy(true);
    setError('');
    const price = product.salePrice ?? product.price;
    const cartProduct = { id, name: product.name, slug: product.slug, image: photo?.url, price };
    try {
      if (user) {
        await storeApi.addCart({ productId: id, variantId, qty: 1 });
        await loadServer();
      } else {
        addLocal(cartProduct, { id: variantId, sku: variant.sku, size: variant.size, color: variant.color, stock: variant.stock });
      }
      setAdded(true);
      window.setTimeout(() => setAdded(false), 1200);
      setSheetOpen(false);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  }

  return <article className="relative min-w-0">
    <Link to={detail} aria-label={product.name} className="block overflow-hidden rounded-t-[3rem] rounded-b-2xl border border-gold/50 bg-mint/40">
      <div className="product-card-image relative aspect-[.78] overflow-hidden bg-gradient-to-b from-peach to-sky">
        {photo?.url && <img src={photo.url} alt={photo.alt || product.name} onLoad={() => setImageLoaded(true)} className={`size-full object-cover ${imageLoaded ? 'is-loaded' : ''}`} loading="lazy" />}
      </div>
    </Link>
    <button type="button" aria-label={`Wishlist: ${product.name}`} aria-pressed={saved}
      disabled={!ready || busy} onClick={toggleSaved}
      className={`absolute right-1 top-2 grid size-11 place-items-center rounded-full border border-charcoal/20 bg-white text-2xl leading-none text-maroon ${saved ? 'is-saved' : ''} ${heartPop ? 'wishlist-heart-pop' : ''}`}>
      <span aria-hidden="true">{saved ? '♥' : '♡'}</span>
    </button>
    <div className="px-1 py-3">
      <h3 className="break-words font-medium"><Link to={detail}>{product.name}</Link></h3>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
        {onSale ? <>
          <span className="font-semibold text-maroon"><span className="sr-only">Sale price </span>{INR.format(product.salePrice)}</span>
          <s className="text-sm text-charcoal"><span className="sr-only">Original price </span>{INR.format(product.price)}</s>
        </> : INR.format(product.price)}
      </p>
      <button type="button" disabled={!variants.length} onClick={() => { const color = defaultColor || variants[0]?.color || ''; setSelectedColor(color); setVariantId(variants.find((variant) => variant.color === color)?._id || variants[0]?._id || ''); setSheetOpen(true); }} className="mt-3 min-h-11 w-full rounded-full border border-charcoal/20 bg-white px-3 text-sm font-medium hover:bg-mint/40 disabled:cursor-not-allowed disabled:opacity-60">{added ? '✓ Added to bag' : variants.length ? 'Quick add' : 'Out of stock'}</button>
      {error && <p role="alert" className="text-sm text-maroon">{error}</p>}
    </div>
    {sheetOpen && <div className="fixed inset-0 z-50 flex items-end justify-center bg-charcoal/50 sm:items-center sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setSheetOpen(false); }}>
      <section role="dialog" aria-modal="true" aria-labelledby={`quick-add-title-${id}`} className="w-full max-h-[85dvh] overflow-y-auto rounded-t-3xl bg-cream p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:max-w-md sm:rounded-3xl sm:pb-5">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-charcoal/25 sm:hidden" />
        <div className="flex items-start justify-between gap-4"><div><h2 id={`quick-add-title-${id}`} className="font-serif text-2xl">Quick add</h2><p className="mt-1 text-sm">{product.name}</p></div><button type="button" aria-label="Close quick add" onClick={() => setSheetOpen(false)} className="grid size-11 shrink-0 place-items-center rounded-full border border-charcoal/20 bg-white text-xl">×</button></div>
        <fieldset className="mt-5"><legend className="text-sm font-medium">Choose a color</legend><div className="mt-3 flex flex-wrap gap-2">{orderedColors.map((color) => { const colorItems = activeVariants.filter((variant) => variant.color === color); const inStock = colorItems.some((variant) => variant.stock > 0); return <button key={color} type="button" aria-pressed={selectedColor === color} onClick={() => { setSelectedColor(color); const next = colorItems.find((variant) => variant.stock > 0) || colorItems[0]; setVariantId(next?._id || ''); }} className={`min-h-11 rounded-full border px-4 ${selectedColor === color ? 'border-charcoal bg-mint font-semibold' : 'border-charcoal/20 bg-white'}`}>{color}{color === defaultColor ? ' · Default' : ''}{!inStock ? ' · Sold out' : ''}</button>; })}</div></fieldset>
        <fieldset className="mt-4"><legend className="text-sm font-medium">Choose a size · {selectedColor}</legend><div className="mt-3 grid grid-cols-2 gap-2">{colorVariants.map((variant) => <button key={variant._id} type="button" disabled={!variant.stock} aria-pressed={variantId === variant._id} onClick={() => setVariantId(variant._id)} className={`min-h-11 rounded-xl border px-3 text-left text-sm disabled:opacity-50 ${variantId === variant._id ? 'border-charcoal bg-mint font-semibold' : 'border-charcoal/20 bg-white'}`}>{variant.size}{variant.stock ? '' : ' · Sold out'}</button>)}</div></fieldset>
        {error && <p role="alert" className="mt-3 text-sm text-maroon">{error}</p>}
        <button type="button" disabled={!variants.some((variant) => variant._id === variantId) || busy} onClick={addSelectedVariant} className="mt-5 min-h-12 w-full rounded-full bg-gold font-medium disabled:opacity-60">{busy ? 'Adding…' : added ? '✓ Added to bag' : 'Add to bag'}</button>
      </section>
    </div>}
  </article>;
}
