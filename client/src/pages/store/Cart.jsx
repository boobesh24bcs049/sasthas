import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { PageState } from '../../components/common/PageState';
import { PromoCodeField, usePromoCode } from '../../components/store/PromoCode';
import { FeaturedOffer } from '../../components/store/FeaturedOffer';
import { DemoNotice } from '../../components/store/DemoNotice';
import {
  PurchaseLayout, PurchasePanel, PurchasePhoto, PurchaseTotals, purchaseMoney,
} from '../../components/store/PurchaseLayout';
import { storeApi } from '../../services/store';
import { useAuth } from '../../store/auth';
import { useCart } from '../../store/cart';
import { useOrderQuote } from '../../hooks/useOrderQuote';

function CartLine({ item, busy, disabled, changeLine }) {
  const color = item.variant.color ? '?' + new URLSearchParams({ color: item.variant.color }) : '';
  const productUrl = `/product/${item.product.slug || item.product.id}${color}`;
  return <li aria-busy={busy} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 py-4 first:pt-0 last:pb-0 sm:gap-x-5 sm:py-5">
    <Link to={productUrl} aria-label={item.product.name} className="self-start rounded-t-[2rem] rounded-b-lg">
      <PurchasePhoto src={item.product.image} className="w-[4.5rem] sm:w-24" />
    </Link>
    <div className="min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <Link to={productUrl} className="min-w-0 break-words font-medium underline-offset-4 hover:underline">{item.product.name}</Link>
        <p className="shrink-0 font-medium tabular-nums">{purchaseMoney.format(item.lineTotal)}</p>
      </div>
      <p className="mt-1 text-sm text-charcoal/75">{[item.variant.color, item.variant.size].filter(Boolean).join(' · ')}</p>
      {item.qty > 1 && <p className="mt-1 text-sm text-charcoal/75">{purchaseMoney.format(item.product.price)} each</p>}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <div role="group" aria-label={`Quantity for ${item.product.name}`} className="inline-flex items-center rounded-full border border-charcoal/20">
          <button type="button" aria-label="Decrease quantity" disabled={disabled || item.qty <= 1} onClick={() => changeLine(item, item.qty - 1)} className="size-11 rounded-l-full text-lg hover:bg-cream disabled:opacity-40">−</button>
          <span className="min-w-7 text-center text-sm tabular-nums">{item.qty}</span>
          <button type="button" aria-label="Increase quantity" disabled={disabled || item.qty >= item.variant.stock} onClick={() => changeLine(item, item.qty + 1)} className="size-11 rounded-r-full text-lg hover:bg-cream disabled:opacity-40">+</button>
        </div>
        <button type="button" aria-label={`Remove ${item.product.name}`} disabled={disabled} onClick={() => changeLine(item, null)} className="min-h-11 px-2 text-sm text-maroon underline decoration-maroon/30 underline-offset-4 disabled:opacity-50">Remove</button>
      </div>
    </div>
  </li>;
}

export function Cart() {
  const { user, ready } = useAuth();
  const cart = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState(location.state?.checkoutError || '');
  const inFlight = useRef(false);
  const signedIn = user?.role === 'user';
  const promo = usePromoCode({
    initialCode: location.state?.couponCode,
    subtotal: cart.subtotal,
    enabled: ready && signedIn && !loading && !loadError && cart.items.length > 0,
  });

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try { await cart.refresh(); }
    catch (reason) { setLoadError(reason.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { if (ready) load(); }, [ready, user?.id]);

  const couponCode = promo.applied?.code;
  const demo = cart.demoMode;
  const needsQuote = signedIn && !loading && !loadError && cart.items.length > 0 && !promo.checking;
  const quote = useOrderQuote(needsQuote, couponCode, cart.subtotal);

  const run = async (nextAction, task) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setAction(nextAction);
    setNotice('');
    setError('');
    try { await task(); }
    catch (reason) { setError(reason.message); }
    finally { inFlight.current = false; setAction(null); }
  };
  const changeLine = (item, qty) => run(item.id, async () => {
    if (!signedIn) {
      if (qty == null) cart.removeLocal(item.id);
      else cart.updateLocal(item.id, qty);
      await cart.refresh();
    } else {
      try {
        const result = qty == null ? await storeApi.removeCart(item.id) : await storeApi.updateCart(item.id, { qty });
        cart.accept(result.data, user.id);
      } catch (reason) {
        await cart.refresh().catch(() => {});
        throw reason;
      }
    }
    setNotice(qty == null ? `${item.product.name} was removed.` : 'Bag quantity updated.');
  });
  const applyCoupon = (code) => {
    if (!signedIn) {
      navigate('/login', { state: { from: '/cart', couponCode: code } });
      return;
    }
    promo.check(code);
  };
  const checkOut = () => run('checkout', async () => {
    await cart.reviewForCheckout(cart.items, demo);
    if (!signedIn) {
      navigate('/login', { state: { from: demo ? '/cart' : '/checkout', couponCode } });
      return;
    }
    if (quote.data?.demoMode !== demo) {
      throw new Error('Checkout settings changed. Refresh your bag before continuing.');
    }
    if (demo) {
      const { data } = await storeApi.createOrder({ couponCode });
      if (useAuth.getState().user?.id !== user.id) return;
      if (data.paymentStatus !== 'demo' || data.status !== 'confirmed') {
        throw new Error('Checkout settings changed. Refresh your bag before continuing.');
      }
      cart.clear();
      navigate('/order-success/' + data._id, { replace: true });
      return;
    }
    navigate('/checkout', { state: { addressId: location.state?.addressId, couponCode: promo.applied?.code } });
  });

  const disabled = loading || Boolean(action) || promo.checking || Boolean(loadError);
  const itemCount = cart.items.reduce((count, item) => count + item.qty, 0);
  const adjustments = cart.changes;
  return <PurchaseLayout step={0} title="Your shopping bag" demo={demo}>
    {!ready || (loading && !cart.items.length) ? <PageState label="Checking your bag…" /> : <>
      {loadError && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-maroon/10 px-4 py-2 text-maroon">
        <p>{loadError}</p><button type="button" onClick={load} className="px-2 font-medium underline">Try again</button>
      </div>}
      {error && <p role="alert" className="mb-4 rounded-xl bg-maroon/10 p-4 text-maroon">{error}</p>}
      {notice && <p role="status" className="sr-only">{notice}</p>}
      {adjustments && <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-sky/65 px-4 py-2">
        <p role="status">
          {adjustments.removed > 0 && `${adjustments.removed} unavailable ${adjustments.removed === 1 ? 'item was' : 'items were'} removed. `}
          {adjustments.reduced > 0 && 'Some quantities were reduced to match available stock.'}
        </p>
        <button type="button" onClick={cart.clearChanges} className="px-2 text-sm font-medium underline">Dismiss</button>
      </div>}
      {!itemCount ? <div className="rounded-2xl border border-charcoal/10 bg-white px-5 py-12 text-center">
        <h2 className="font-serif text-2xl">{loadError ? 'We couldn’t load your bag' : 'Your bag is empty'}</h2>
        <Link to="/shop" className="mt-5 inline-flex min-h-11 items-center rounded-full bg-gold px-6 font-semibold">Continue shopping</Link>
      </div> : <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8">
        <PurchasePanel title={`${itemCount} ${itemCount === 1 ? 'item' : 'items'}`}>
          <ul className="mt-4 divide-y divide-charcoal/10">
            {cart.items.map((item) => <CartLine key={item.id} item={item} changeLine={changeLine} disabled={disabled} busy={action === item.id} />)}
          </ul>
          <Link to="/shop" className="mt-3 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4">Continue shopping</Link>
        </PurchasePanel>
        <PurchasePanel title="Order summary" sticky>
          <FeaturedOffer className="mt-3" />
          <div className="mb-5 mt-4"><PromoCodeField promo={promo} onApply={applyCoupon} disabled={disabled} /></div>
          <PurchaseTotals subtotal={cart.subtotal} discount={promo.applied?.discount} couponCode={couponCode} {...quote.data} />
          {needsQuote && !quote.data && !quote.error && <p role="status" className="mt-3 text-sm">Updating total…</p>}
          {quote.error && <div role="alert" className="mt-4 rounded-xl bg-blush/30 p-3">
            {quote.error} <button className="px-2 underline" onClick={() => { load(); quote.reload(); }}>Try again</button>
          </div>}
          {demo && <DemoNotice className="mt-4 rounded-xl bg-mint/50 p-3" />}
          <button type="button" disabled={disabled || (signedIn && !quote.data)} onClick={checkOut} className="mt-5 min-h-12 w-full rounded-full bg-gold px-5 font-semibold hover:bg-gold/85 disabled:opacity-50">
            {action === 'checkout' ? 'Checking your bag…' : demo ? (signedIn ? 'Complete demo checkout' : 'Sign in for demo checkout') : 'Continue to delivery'}
          </button>
        </PurchasePanel>
      </div>}
    </>}
  </PurchaseLayout>;
}
