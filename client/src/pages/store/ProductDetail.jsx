import { ReviewForm } from '../../components/store/ReviewForm';
import { DemoNotice } from '../../components/store/DemoNotice';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { INR } from '../../config/constants';
import { PageState } from '../../components/common/PageState';
import { CatalogImage, isOnSale, ProductPrice, productImagesForColor } from '../../components/store/CatalogMedia';
import { ProductOptions, useProductOptions } from '../../components/store/ProductOptions';
import { ShopDialog } from '../../components/store/ShopDialog';
import { ProductModelPreview } from '../../components/store/ProductModelPreview';
import { StoreIcon } from '../../components/store/StoreIcon';
import { storeApi } from '../../services/store';
import { useAuth } from '../../store/auth';
import { useCart } from '../../store/cart';
import { useStoreRefresh } from '../../hooks/useStoreRefresh';

function ProductGallery({ images, name, color, modelUrl }) {
  const [active, setActive] = useState(0);
  const [enlarged, setEnlarged] = useState(false);
  const touchStart = useRef(null);
  const index = Math.min(active, Math.max(0, images.length - 1));
  const image = images[index];

  function step(direction) {
    setActive((previous) => (Math.min(previous, images.length - 1) + direction + images.length) % images.length);
  }

  function swipeEnd(event) {
    const start = touchStart.current;
    touchStart.current = null;
    const end = event.changedTouches[0];
    if (!start || !end || images.length < 2) return;
    const horizontal = end.clientX - start.clientX;
    const vertical = end.clientY - start.clientY;
    if (Math.abs(horizontal) > 40 && Math.abs(horizontal) > Math.abs(vertical)) step(horizontal < 0 ? 1 : -1);
  }

  return <div className="min-w-0 md:col-start-1 md:row-span-2 md:row-start-1">
    <div
      className={`relative max-h-[740px] touch-pan-y overflow-hidden rounded-2xl bg-[#f0e9de] ${image ? 'aspect-[4/5]' : 'aspect-[4/3]'}`}
      onTouchStart={(event) => { touchStart.current = event.touches[0]; }}
      onTouchEnd={swipeEnd}
      onTouchCancel={() => { touchStart.current = null; }}
    >
      <CatalogImage image={image} alt={`${name}${color ? ` in ${color}` : ''}, view ${index + 1}`} sizes="(min-width: 1200px) 650px, (min-width: 768px) 55vw, 100vw" priority />
      {images.length > 1 && <>
        <button type="button" aria-label="Previous photo" onClick={() => step(-1)} className="absolute left-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-charcoal/10 bg-white hover:border-gold"><StoreIcon name="chevron" className="size-5 rotate-90" /></button>
        <button type="button" aria-label="Next photo" onClick={() => step(1)} className="absolute right-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-charcoal/10 bg-white hover:border-gold"><StoreIcon name="chevron" className="size-5 -rotate-90" /></button>
        <p className="absolute bottom-3 left-3 rounded-full bg-white px-3 py-2 text-xs font-medium" aria-live="polite">{index + 1} of {images.length}</p>
      </>}
      {image && <button type="button" onClick={() => setEnlarged(true)} className="absolute bottom-3 right-3 min-h-11 rounded-full border border-charcoal/10 bg-white px-4 text-sm font-medium">Enlarge photo</button>}
    </div>
    {images.length > 1 && <div className="mt-3 flex gap-3 overflow-x-auto p-1" role="group" aria-label="Product photos">
      {images.map((item, position) => <button
        key={item._id || item.publicId || item.url}
        type="button"
        aria-label={`Show photo ${position + 1}`}
        aria-pressed={position === index}
        onClick={() => setActive(position)}
        className={`aspect-[4/5] w-16 shrink-0 overflow-hidden rounded-lg border-2 ${position === index ? 'border-maroon' : 'border-transparent'}`}
      ><CatalogImage image={{ ...item, alt: '' }} sizes="64px" /></button>)}
    </div>}
    {modelUrl && <ProductModelPreview key={modelUrl} url={modelUrl} name={name} image={image} />}
    {enlarged && image && <ShopDialog title={name} onClose={() => setEnlarged(false)}>
      <div onKeyDown={(event) => {
        if (images.length < 2 || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        step(event.key === 'ArrowLeft' ? -1 : 1);
      }}>
        <div className="h-[min(55dvh,30rem)] overflow-hidden rounded-lg bg-[#f0e9de]">
          <CatalogImage image={image} alt={`${name}, view ${index + 1}`} sizes="(max-width: 639px) 100vw, 460px" contain />
        </div>
        {images.length > 1 && <div className="mt-3 flex items-center justify-between gap-2">
          <button type="button" aria-label="Previous enlarged photo" onClick={() => step(-1)}
            className="grid size-11 place-items-center rounded-full border border-charcoal/20 bg-white hover:border-gold">
            <StoreIcon name="chevron" className="size-5 rotate-90" />
          </button>
          <p className="text-sm font-medium tabular-nums" aria-live="polite">{index + 1} of {images.length}</p>
          <button type="button" aria-label="Next enlarged photo" onClick={() => step(1)}
            className="grid size-11 place-items-center rounded-full border border-charcoal/20 bg-white hover:border-gold">
            <StoreIcon name="chevron" className="size-5 -rotate-90" />
          </button>
        </div>}
      </div>
    </ShopDialog>}
  </div>;
}

function ProductReviews({ reviews = [], children }) {
  return <section id="reviews" className="mt-10 scroll-mt-44 border-t border-charcoal/15 pt-7 sm:mt-14">
    <h2 className="font-serif text-3xl">Verified buyer reviews</h2>
    {children}
    {reviews.length === 0 ? <p className="mt-3 text-charcoal/75">No reviews for this product yet.</p> : (
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {reviews.map((review) => {
          const rating = Math.min(5, Math.max(0, Math.round(review.rating || 0)));
          return <li key={review._id || review.id} className="rounded-xl border border-charcoal/15 bg-white p-4">
            <p aria-label={`${rating} out of 5 stars`} className="text-maroon"><span aria-hidden="true">{'★'.repeat(rating)}{'☆'.repeat(5 - rating)}</span></p>
            {review.comment && <p className="mt-2 whitespace-pre-line break-words">{review.comment}</p>}
            {review.user?.name && <p className="mt-2 text-sm text-charcoal/75">{review.user.name}</p>}
          </li>;
        })}
      </ul>
    )}
  </section>;
}

export function ProductDetail() {
  const { id } = useParams();
  return <ProductDetails key={id} id={id} />;
}

function ProductDetails({ id }) {
  const [state, setState] = useState({});
  const [notice, setNotice] = useState(null);
  const [action, setAction] = useState('');
  const inFlight = useRef(false);
  const optionGroup = useRef(null);
  const [revision, refresh] = useStoreRefresh();
  const user = useAuth((current) => current.user);
  const ready = useAuth((current) => current.ready);
  const addItem = useCart((current) => current.addItem);
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const options = useProductOptions(state.product, {
    color: params.get('color'),
    onColorChange(color) {
      const next = new URLSearchParams(params);
      next.set('color', color);
      setParams(next, { replace: true, state: { preserveScroll: true } });
    },
  });

  useEffect(() => {
    let current = true;
    storeApi.product(id)
      .then(({ data }) => { if (current) setState({ product: data }); })
      .catch((error) => { if (current) setState({ error: error.message, status: error.status }); });
    return () => { current = false; };
  }, [id, revision]);

  if (state.status === 404) return <section className="mx-auto max-w-xl px-5 py-16 text-center sm:py-24">
    <h1 className="font-serif text-4xl">This product is no longer available</h1>
    <Link to="/shop" className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-maroon px-5 font-medium text-white">Browse the shop</Link>
  </section>;
  if (state.error) return <PageState type="error" message={state.error} retry={refresh} />;
  if (!state.product) return <PageState label="Loading product…" />;

  const product = state.product;
  const productId = product.id || product._id;
  const saved = user?.role === 'user' && Boolean(user.wishlist?.includes(productId));
  const images = productImagesForColor(product, options.group?.color, options.defaultColor);
  const canBuy = options.hasStock && ready && !action;
  const buttonLabel = action === 'add' ? 'Adding…'
    : options.selected ? 'Add to bag'
    : !options.hasStock ? 'Sold out'
    : options.availableCount ? 'Select a size' : 'Choose a colour';

  async function run(nextAction, job, success) {
    if (inFlight.current) return;
    inFlight.current = true;
    setNotice(null);
    setAction(nextAction);
    try {
      await job();
      setNotice({ text: success, showBag: nextAction === 'add' });
    } catch (error) {
      setNotice({ text: error.message, error: true });
      if (nextAction === 'add') refresh();
    } finally {
      inFlight.current = false;
      setAction('');
    }
  }

  function add() {
    if (!options.selected) {
      optionGroup.current?.scrollIntoView({ block: 'center' });
      optionGroup.current?.focus({ preventScroll: true });
      return;
    }
    run('add', () => addItem(productId, options.selected._id), 'Added to your bag.');
  }

  function toggleWishlist() {
    if (user?.role !== 'user') {
      navigate('/login', { state: { from: location.pathname + location.search } });
      return;
    }
    run('wishlist', () => saved ? storeApi.removeWishlist(productId) : storeApi.addWishlist(productId), saved ? 'Removed from wishlist.' : 'Saved to wishlist.');
  }

  return <section className="px-4 pb-12 pt-4 [overflow-wrap:anywhere] sm:px-8 lg:px-12">
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-x-2 text-charcoal">
      <Link to="/" className="inline-flex min-h-11 items-center underline underline-offset-4">Home</Link>
      <span aria-hidden="true">›</span>
      <Link to="/shop" className="inline-flex min-h-11 items-center underline underline-offset-4">Shop all</Link>
      {product.category?.slug && <>
        <span aria-hidden="true">›</span>
        <Link to={`/category/${product.category.slug}`} className="inline-flex min-h-11 items-center underline underline-offset-4">{product.category.name}</Link>
      </>}
      <span aria-hidden="true" className="hidden md:inline">›</span>
      <span aria-current="page" className="sr-only md:not-sr-only">{product.name}</span>
    </nav>

    <div className="mt-2 grid items-start gap-y-5 md:mt-3 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-7 lg:gap-x-12">
      <header className="min-w-0 md:col-start-2 md:row-start-1">
        <h1 className="break-words font-serif text-3xl leading-tight sm:text-4xl lg:text-5xl">{product.name}</h1>
        {product.ratingCount > 0 && <Link to={location.search + '#reviews'} className="inline-flex min-h-11 items-center gap-2 text-sm underline underline-offset-4">
          <span aria-hidden="true" className="text-maroon">★</span>
          {Number(product.ratingAvg).toFixed(1)} out of 5 · {product.ratingCount} {product.ratingCount === 1 ? 'review' : 'reviews'}
        </Link>}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <ProductPrice product={product} className="text-2xl" />
          {isOnSale(product) && <span className="rounded-md bg-blush/60 px-2 py-1 text-sm font-semibold text-maroon">Save {INR.format(product.price - product.salePrice)}</span>}
        </div>
      </header>

      <ProductGallery key={options.group?.key || 'default'} images={images} name={product.name} color={options.group?.color} modelUrl={product.modelUrl} />
      <div className="min-w-0 md:col-start-2 md:row-start-2">
        <div ref={optionGroup} tabIndex={-1} aria-label="Product options" className="rounded-xl border border-charcoal/15 bg-white p-4 sm:p-5">
          <ProductOptions options={options} disabled={Boolean(action)} onChange={() => setNotice(null)} />
          {options.selected && <p className="mt-4 text-sm text-charcoal/75" aria-live="polite">
            {options.selected.stock <= 3 ? `Only ${options.selected.stock} left in this size` : 'In stock'}
          </p>}
        </div>

        <div className="fixed inset-x-0 bottom-[calc(var(--store-mobile-nav-height,3.75rem)+env(safe-area-inset-bottom))] z-20 border-t border-charcoal/15 bg-white px-4 py-2.5 md:static md:mt-5 md:border-0 md:bg-transparent md:p-0">
          {notice && <p role={notice.error ? 'alert' : 'status'} className={`mb-2 break-words text-sm ${notice.error ? 'text-maroon' : 'text-charcoal'}`}>
            {notice.text}{notice.showBag && <Link to="/cart" className="ml-2 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">View bag</Link>}
          </p>}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="shrink-0 text-sm font-semibold tabular-nums md:hidden">{INR.format(isOnSale(product) ? product.salePrice : product.price)}</div>
            <button type="button" disabled={!canBuy} onClick={add} className="min-h-12 min-w-0 flex-1 rounded-lg bg-maroon px-2 font-semibold text-white transition-colors hover:bg-charcoal disabled:opacity-50">
              {buttonLabel}
            </button>
            <button
              type="button"
              disabled={!ready || Boolean(action)}
              aria-pressed={saved}
              aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
              onClick={toggleWishlist}
              className={`grid size-12 shrink-0 place-items-center rounded-lg border text-maroon disabled:opacity-50 ${saved ? 'border-blush bg-blush' : 'border-charcoal/20 bg-white hover:bg-cream'}`}
            ><StoreIcon name="heart" className={saved ? 'size-5 fill-current' : 'size-5'} /></button>
          </div>
        </div>

        <div className="mt-6 divide-y divide-charcoal/15 border-y border-charcoal/15">
          {product.description && <details open>
            <summary className="min-h-11 cursor-pointer py-3 font-semibold">Product details</summary>
            <p className="whitespace-pre-line break-words pb-4 text-charcoal/80">{product.description}</p>
          </details>}
          {product.demoMode ? <DemoNotice className="py-3 text-charcoal" /> : <details>
            <summary className="min-h-11 cursor-pointer py-3 font-semibold">Delivery and returns</summary>
            <div className="space-y-2 pb-4 text-charcoal/80">
              <p>See the delivery charge and final total at checkout.</p>
              <p>Track an order or request an eligible return from <Link to="/orders" className="underline underline-offset-4">your orders</Link>.</p>
            </div>
          </details>}
        </div>
      </div>
    </div>

    <ProductReviews reviews={product.reviews}>
      {user?.role === 'user' && product.canReview && <ReviewForm productId={productId} review={product.myReview} onSaved={refresh} />}
    </ProductReviews>
  </section>;
}
