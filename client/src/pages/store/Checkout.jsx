import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useOrderQuote } from '../../hooks/useOrderQuote';
import { checkoutKey } from '../../config/constants';
import { PageState } from '../../components/common/PageState';
import { PromoCodeField, usePromoCode } from '../../components/store/PromoCode';
import { FeaturedOffer } from '../../components/store/FeaturedOffer';
import {
  AddressFields, blankAddress, DeliveryAddress, PurchaseAccount, PurchaseItems, PurchaseLayout, PurchasePanel, PurchaseTotals,
} from '../../components/store/PurchaseLayout';
import { storeApi } from '../../services/store';
import { useAuth } from '../../store/auth';
import { useCart } from '../../store/cart';

function AddressForm({ address, formRef, onChange, onSave, onCancel, disabled, saving, error }) {
  return <form ref={formRef} onSubmit={onSave} className="mt-4">
    <fieldset disabled={disabled} className="grid min-w-0 gap-4 sm:grid-cols-2">
      <AddressFields address={address} onChange={onChange} />
      <label className="inline-flex min-h-11 items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" checked={address.isDefault} onChange={(event) => onChange('isDefault', event.target.checked)} className="size-4 accent-maroon" />
        Make this my default delivery address
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" className="min-h-11 rounded-full bg-gold px-5 font-semibold disabled:opacity-60">{saving ? 'Saving address…' : 'Save address'}</button>
        {onCancel && <button type="button" onClick={onCancel} className="min-h-11 px-3 text-sm font-medium underline underline-offset-4">Cancel</button>}
      </div>
    </fieldset>
    {error && <p role="alert" className="mt-3 rounded-lg bg-maroon/10 p-3 text-sm text-maroon">{error}</p>}
  </form>;
}

export function Checkout() {
  const user = useAuth((state) => state.user);
  const cart = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [addressId, setAddressId] = useState(location.state?.addressId);
  const [address, setAddress] = useState(blankAddress);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [addressError, setAddressError] = useState('');
  const [orderError, setOrderError] = useState('');
  const [action, setAction] = useState(null);
  const inFlight = useRef(false);
  const addressForm = useRef(null);
  const addressOptions = useRef(null);
  const addAddress = useRef(null);
  const pendingFocus = useRef(null);

  const promo = usePromoCode({
    initialCode: location.state?.couponCode,
    subtotal: cart.subtotal,
    enabled: Boolean(user?.id && !loading && !loadError && cart.items.length && !cart.changes),
  });
  const load = async () => {
    setLoading(true);
    setLoadError('');
    try { await cart.refresh(); }
    catch (reason) { setLoadError(reason.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { if (user?.id) load(); }, [user?.id]);

  const addresses = user?.addresses || [];
  const selected = addresses.find((item) => item._id === addressId) || addresses.find((item) => item.isDefault) || addresses[0];
  const editing = showAddressForm || !addresses.length;
  const disabled = Boolean(action) || promo.checking;
  useEffect(() => {
    if (disabled) return;
    if (pendingFocus.current === 'form') addressForm.current?.querySelector('input')?.focus();
    if (pendingFocus.current === 'selection') addressOptions.current?.querySelector('input:checked')?.focus();
    if (pendingFocus.current === 'add') addAddress.current?.focus();
    pendingFocus.current = null;
  }, [disabled, editing]);
  const code = promo.applied?.code;
  const ready = !loading && !loadError && cart.items.length > 0 && !cart.changes && !promo.checking;
  const { data: quoted, error: quoteError, reload } = useOrderQuote(ready, code, cart.subtotal);
  const canPay = Boolean(checkoutKey(quoted?.checkoutKey));
  if (cart.demoMode || quoted?.demoMode) return <Navigate to="/cart" replace state={{ couponCode: code || location.state?.couponCode }} />;

  const saveAddress = async (event) => {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setAction('address');
    setAddressError('');
    try {
      const { data } = await storeApi.addAddress(address);
      if (useAuth.getState().user?.id !== user.id) return;
      pendingFocus.current = 'selection';
      useAuth.setState((state) => ({ user: { ...state.user, addresses: data } }));
      const added = data.find((item) => !addresses.some((previous) => previous._id === item._id));
      setAddressId(added?._id);
      setAddress(blankAddress);
      setShowAddressForm(false);
    } catch (reason) {
      setAddressError(reason.message);
    } finally {
      inFlight.current = false;
      setAction(null);
    }
  };
  const continueToPayment = async () => {
    if (inFlight.current || !selected?._id || editing || disabled || !canPay) return;
    inFlight.current = true;
    setAction('order');
    setOrderError('');
    try {
      await cart.reviewForCheckout(cart.items, cart.demoMode);
      const result = await storeApi.createOrder({
        addressId: selected._id,
        ...(promo.applied ? { couponCode: promo.applied.code } : {}),
      });
      if (useAuth.getState().user?.id !== user.id) return;
      if (result.data.paymentStatus === 'demo') {
        cart.clear();
        navigate(`/order-success/${result.data._id}`, { replace: true });
      } else navigate(`/payment/${result.data._id}`);
    } catch (reason) {
      if (reason.status === 409) navigate('/cart', { state: { ...checkoutState, checkoutError: reason.message } });
      else setOrderError(reason.message);
    } finally {
      inFlight.current = false;
      setAction(null);
    }
  };
  const summaryItems = cart.items.map((item) => ({
    id: item.id, name: item.product.name, image: item.product.image, color: item.variant.color,
    size: item.variant.size, qty: item.qty, price: item.product.price,
  }));

  const checkoutState = { addressId: selected?._id, couponCode: promo.applied?.code };
  return <PurchaseLayout step={1} title="Delivery details" bagState={checkoutState} navigationLocked={Boolean(action)}>
    {loading ? <PageState label="Checking your bag…" /> : loadError ? (
      <PageState type="error" message={loadError} retry={load} />
    ) : !cart.items.length || cart.changes ? (
      <PurchasePanel title={cart.changes ? 'Your bag has changed' : 'Your bag is empty'}>
        <Link to={cart.changes ? '/cart' : '/shop'} state={cart.changes ? checkoutState : undefined} className="mt-4 inline-flex min-h-11 items-center rounded-full bg-gold px-5 font-semibold">
          {cart.changes ? 'Review your bag' : 'Continue shopping'}
        </Link>
      </PurchasePanel>
    ) : <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8">
      <div className="min-w-0 space-y-5">
        <PurchasePanel title="Shipping address">
          {addresses.length > 0 && <fieldset ref={addressOptions} disabled={disabled || editing} className="mt-4 space-y-2.5 disabled:opacity-60">
            <legend className="sr-only">Select a saved address</legend>
            {addresses.map((item) => {
              const checked = selected?._id === item._id;
              return <label key={item._id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${checked ? 'border-gold bg-mint/35' : 'border-charcoal/15 hover:bg-cream'}`}>
                <input type="radio" name="shipping-address" checked={checked} onChange={() => { setAddressId(item._id); setOrderError(''); }} className="mt-1 size-4 shrink-0 accent-maroon" />
                <span className="min-w-0 flex-1">
                  <span className="mb-1 flex flex-wrap items-center gap-2 break-all font-semibold">{item.label}{item.isDefault && <span className="rounded-full bg-mint/65 px-2 py-0.5 text-xs font-medium">Default</span>}</span>
                  <DeliveryAddress address={item} as="span" />
                </span>
              </label>;
            })}
          </fieldset>}
          {editing ? <AddressForm
            address={address}
            formRef={addressForm}
            onChange={(key, value) => setAddress((current) => ({ ...current, [key]: value }))}
            onSave={saveAddress}
            onCancel={addresses.length ? () => {
              pendingFocus.current = 'add';
              setAddress(blankAddress); setAddressError(''); setShowAddressForm(false);
            } : undefined}
            disabled={disabled}
            saving={action === 'address'}
            error={addressError}
          /> : <button ref={addAddress} type="button" disabled={disabled} onClick={() => {
            pendingFocus.current = 'form';
            setShowAddressForm(true);
          }} className="mt-4 min-h-11 rounded-full border border-charcoal/20 px-5 text-sm font-semibold hover:bg-cream disabled:opacity-50">Add another address</button>}
        </PurchasePanel>
        <PurchaseAccount user={user} action={!disabled && <Link to="/profile" state={{ checkoutState }} className="inline-flex min-h-11 items-center text-sm font-medium text-maroon underline underline-offset-4">Edit account details</Link>} />
      </div>
      <PurchasePanel title="Order summary" sticky>
        <PurchaseItems items={summaryItems} />
        <FeaturedOffer className="mt-3" />
        <div className="mb-5 mt-3"><PromoCodeField promo={promo} onApply={promo.check} disabled={Boolean(action)} /></div>
        {quoted ? <PurchaseTotals {...quoted} couponCode={code} /> : quoteError ? (
          <div role="alert" className="rounded-xl bg-blush/30 p-3">
            {quoteError} <button className="px-2 underline" onClick={() => { load(); reload(); }}>Try again</button>
          </div>
        ) : <p role="status">Calculating delivery and total…</p>}
        {orderError && <p role="alert" className="mt-4 rounded-lg bg-maroon/10 p-3 text-sm text-maroon">{orderError}</p>}
        {quoted && !canPay && <p role="status" className="mt-4 rounded-xl bg-sky p-4">Online payment is temporarily unavailable. Your bag is saved.</p>}
        <button type="button" disabled={!selected || editing || disabled || !canPay} onClick={continueToPayment} className="mt-5 min-h-12 w-full rounded-full bg-gold px-5 font-semibold hover:bg-gold/85 disabled:opacity-50">
          {action === 'order' ? 'Preparing your order…' : editing ? 'Save an address to continue' : 'Continue to payment'}
        </button>
      </PurchasePanel>
    </div>}
  </PurchaseLayout>;
}
