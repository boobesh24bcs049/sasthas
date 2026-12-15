import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { INR } from '../../config/constants';
import { PageState } from '../../components/common/PageState';
import { storeApi } from '../../services/store';
import { useAuth } from '../../store/auth';
import { useCart } from '../../store/cart';

function galleryFor(product, color) {
  const all = product.images || [];
  const key = (color || product.defaultColor || '').toLowerCase();
  return all.filter((image) => image.color?.toLowerCase() === key);
}

export function ProductDetail() {
  const { id } = useParams();
  const [state, setState] = useState({ loading: true });
  const [variantId, setVariantId] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [notice, setNotice] = useState('');
  const [activeImage, setActiveImage] = useState(0);
  const touchStartX = useRef(null);
  const user = useAuth((state) => state.user);
  const addLocal = useCart((state) => state.addLocal);
  const loadServer = useCart((state) => state.loadServer);
  const navigate = useNavigate();

  useEffect(() => {
    setState({ loading: true }); setActiveImage(0);
    storeApi.product(id).then((result) => {
      setState({ product: result.data });
      const colors = [...new Set(result.data.variants.filter((variant) => variant.isActive).map((variant) => variant.color))];
      const initialColor = colors.includes(result.data.defaultColor) ? result.data.defaultColor : colors[0] || '';
      setSelectedColor(initialColor);
      setVariantId(result.data.variants.find((variant) => variant.isActive && variant.color === initialColor && variant.stock)?.['_id'] || '');
    }).catch((error) => setState({ error: error.message }));
  }, [id]);

  const add = async () => {
    const variant = state.product.variants.find((item) => item._id === variantId);
    if (!variant) return setNotice('Choose an available size and color.');
    const product = { id: state.product.id || state.product._id, name: state.product.name, slug: state.product.slug, image: galleryFor(state.product, selectedColor)[0]?.url, price: state.product.salePrice ?? state.product.price };
    try {
      if (user) { await storeApi.addCart({ productId: product.id, variantId, qty: 1 }); await loadServer(); }
      else addLocal(product, { id: variantId, sku: variant.sku, size: variant.size, color: variant.color, stock: variant.stock }, 1);
      setNotice('Added to your bag.');
    } catch (error) { setNotice(error.message); }
  };
  const save = async () => {
    if (!user) return navigate('/login', { state: { from: `/product/${id}` } });
    try { await storeApi.addWishlist(state.product.id || state.product._id); setNotice('Saved to wishlist.'); }
    catch (error) { setNotice(error.message); }
  };
  if (state.loading) return <PageState />;
  if (state.error) return <PageState type="error" message={state.error} />;
  const product = state.product;
  const selected = product.variants.find((variant) => variant._id === variantId);
  const availableColors = [...new Set(product.variants.filter((variant) => variant.isActive).map((variant) => variant.color))];
  const defaultColor = availableColors.includes(product.defaultColor) ? product.defaultColor : availableColors[0];
  const orderedColors = [defaultColor, ...availableColors.filter((color) => color !== defaultColor)];
  const variantsForColor = (color) => product.variants.filter((variant) => variant.isActive && variant.color === color);
  const selectedColorVariants = variantsForColor(selectedColor);
  const defaultVariants = variantsForColor(defaultColor);
  const selectedSizes = [...new Set(selectedColorVariants.filter((variant) => variant.stock > 0).map((variant) => variant.size))];
  const defaultSizes = [...new Set(defaultVariants.filter((variant) => variant.stock > 0).map((variant) => variant.size))];
  const availabilityDiffers = selectedColor !== defaultColor && (selectedSizes.slice().sort().join('|') !== defaultSizes.slice().sort().join('|') || selectedColorVariants.some((variant) => defaultVariants.some((base) => base.size === variant.size && base.stock !== variant.stock)));
  const images = galleryFor(product, selectedColor);
  const showImage = (index) => setActiveImage((index + images.length) % images.length);
  const swipeStart = (event) => { touchStartX.current = event.touches[0].clientX; };
  const swipeEnd = (event) => {
    if (touchStartX.current == null || images.length < 2) return;
    const distance = event.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(distance) > 45) showImage(activeImage + (distance < 0 ? 1 : -1));
    touchStartX.current = null;
  };

  return <section className="px-5 py-6 md:px-12">
    <Link to="/shop" className="text-sm underline">← Back to shop</Link>
    <div className="mt-5 grid gap-8 md:grid-cols-2">
      <div>
        <div className="relative aspect-[.8] overflow-hidden rounded-t-[10rem] rounded-b-[3rem] border border-gold bg-mint/40" onTouchStart={swipeStart} onTouchEnd={swipeEnd} aria-label={`Product image ${activeImage + 1} of ${images.length}`}>
          {images[activeImage]?.url ? <img key={images[activeImage].url} src={images[activeImage].url} alt={images[activeImage].alt || `${product.name}, view ${activeImage + 1}`} className="size-full object-cover" /> : <p className="grid size-full place-items-center p-6 text-center text-charcoal/70">No photos are available for {selectedColor || 'this color'} yet.</p>}
          {images.length > 1 && <>
            <button type="button" aria-label="Previous product image" onClick={() => showImage(activeImage - 1)} className="absolute left-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-xl shadow">‹</button>
            <button type="button" aria-label="Next product image" onClick={() => showImage(activeImage + 1)} className="absolute right-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-xl shadow">›</button>
            <span className="absolute bottom-3 right-3 rounded-full bg-charcoal/80 px-3 py-1 text-sm text-white">{activeImage + 1} / {images.length}</span>
          </>}
        </div>
        {images.length > 1 && <div className="mt-3 flex gap-3 overflow-x-auto pb-2" aria-label="Choose product image">{images.map((image, index) => <button type="button" key={image.id || image.publicId || image.url} aria-label={`Show image ${index + 1}${image.alt ? `: ${image.alt}` : ''}`} aria-pressed={activeImage === index} onClick={() => showImage(index)} className={`min-h-11 min-w-16 w-16 aspect-[3/4] overflow-hidden rounded-t-[2rem] rounded-b-xl border ${activeImage === index ? 'border-charcoal ring-2 ring-gold' : 'border-charcoal/20'}`}><img src={image.url} alt="" className="size-full object-cover" /></button>)}</div>}
      </div>
      <div><p className="text-sm uppercase tracking-[.2em] text-walnut">{product.category?.name}</p><h1 className="mt-2 font-serif text-5xl">{product.name}</h1><p className="mt-4 text-2xl">{INR.format(product.salePrice ?? product.price)}</p><p className="mt-1 text-sm text-charcoal/70">Same price across colors</p><p className="mt-5 text-charcoal/75">{product.description}</p>
        <div className="mt-6"><p className="font-medium">Choose a color</p><div className="mt-3 flex flex-wrap gap-2">{orderedColors.map((color) => { const colorVariants = variantsForColor(color); const inStock = colorVariants.some((variant) => variant.stock > 0); return <button key={color} type="button" aria-pressed={selectedColor === color} onClick={() => { setSelectedColor(color); setActiveImage(0); const firstAvailable = colorVariants.find((variant) => variant.stock > 0) || colorVariants[0]; setVariantId(firstAvailable?._id || ''); }} className={`min-h-11 rounded-full border px-4 ${selectedColor === color ? 'border-gold bg-gold' : 'border-charcoal/20 bg-white'}`}>{color}{color === defaultColor ? ' · Default' : ''}{!inStock ? ' · Out of stock' : ''}</button>; })}</div></div>
        <div className="mt-5"><p className="font-medium">Sizes in {selectedColor || 'this color'}</p><div className="mt-3 flex flex-wrap gap-2">{selectedColorVariants.map((variant) => <button key={variant._id} type="button" disabled={!variant.stock} aria-pressed={variantId === variant._id} onClick={() => setVariantId(variant._id)} className={`min-h-11 rounded-full border px-4 disabled:cursor-not-allowed disabled:opacity-50 ${variantId === variant._id ? 'border-gold bg-gold' : 'border-charcoal/20 bg-white'}`}>{variant.size}{variant.stock ? '' : ' · Sold out'}</button>)}</div>{selectedSizes.length > 0 && <p className="mt-2 text-sm text-charcoal/70">Available sizes: {selectedSizes.join(', ')}</p>}{availabilityDiffers && <p role="status" className="mt-3 rounded-xl bg-sky p-3 text-sm">Compared with default {defaultColor}: available sizes or stock levels differ. {selectedColor}: {selectedColorVariants.map((variant) => `${variant.size} (${variant.stock} in stock)`).join(', ') || 'unavailable'}. {defaultColor}: {defaultVariants.map((variant) => `${variant.size} (${variant.stock} in stock)`).join(', ') || 'unavailable'}. Price stays the same across colors.</p>}</div>
        {notice && <p className="mt-4 rounded-xl bg-sky p-3">{notice}</p>}
        <div className="mt-6 flex gap-3"><button disabled={!selected || selected.stock < 1} onClick={add} className="min-h-12 flex-1 rounded-full bg-gold font-medium disabled:opacity-50">{selected?.stock ? 'Add to bag' : 'Select an available size'}</button><button onClick={save} aria-label="Save to wishlist" className="min-h-12 rounded-full border border-charcoal/20 px-5">♡</button></div>
        <p className="mt-5 text-sm text-charcoal/65">Secure checkout, shipping, and returns are confirmed before payment.</p>
      </div>
    </div>
    <section className="mt-12 border-t border-charcoal/10 pt-8"><h2 className="font-serif text-3xl">Verified buyer reviews</h2>{product.reviews?.length ? <div className="mt-4 grid gap-3 md:grid-cols-2">{product.reviews.map((review) => <article key={review._id} className="rounded-2xl bg-white p-4"><p>{'★'.repeat(review.rating)}</p><p className="mt-2">{review.comment}</p><p className="mt-2 text-sm text-charcoal/60">{review.user?.name}</p></article>)}</div> : <p className="mt-3 text-charcoal/70">Reviews from verified buyers will appear here.</p>}</section>
  </section>;
}
