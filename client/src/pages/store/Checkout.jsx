import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useOrderQuote } from '../../hooks/useOrderQuote';
import { checkoutKey } from '../../config/constants';
import { PageState } from '../../components/common/PageState';
import { PromoCodeField, usePromoCode } from '../../components/store/PromoCode';
import { DeliveryAddress, PurchaseAccount, PurchaseItems, PurchaseLayout, PurchasePanel, PurchaseTotals } from '../../components/store/PurchaseLayout';
import { storeApi } from '../../services/store';
import { useAuth } from '../../store/auth';
import { useCart } from '../../store/cart';

const blankAddress = {
  label: 'Home', fullName: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '', isDefault: false,
};

const addressFields = [
  { key: 'fullName', label: 'Full name', autoComplete: 'shipping name', maxLength: 120, minLength: 2, wide: true },
  { key: 'phone', label: 'Delivery phone', type: 'tel', inputMode: 'numeric', autoComplete: 'shipping tel', minLength: 7, maxLength: 20 },
  { key: 'line1', label: 'Street address', autoComplete: 'shipping address-line1', maxLength: 200, minLength: 3, wide: true },
  { key: 'line2', label: 'Apartment, suite or landmark (optional)', autoComplete: 'shipping address-line2', maxLength: 200, wide: true },
  { key: 'city', label: 'City', autoComplete: 'shipping address-level2', maxLength: 80, minLength: 2 },
  { key: 'state', label: 'State', autoComplete: 'shipping address-level1', maxLength: 80, minLength: 2 },
  { key: 'pincode', label: '6-digit PIN code', autoComplete: 'shipping postal-code', inputMode: 'numeric', pattern: '[0-9]{6}', maxLength: 6 },
  { key: 'label', label: 'Address label', maxLength: 50 },
];

function AddressForm({ address, onChange, onSave, onCancel, disabled, saving, error }) {
  return <form onSubmit={onSave} className="mt-4">
    <fieldset disabled={disabled} className="grid min-w-0 gap-4 sm:grid-cols-2">
      {addressFields.map(({ key, label, wide, ...input }) => <label key={key} className={`block text-sm font-medium ${wide ? 'sm:col-span-2' : ''}`}>
        {label}
        <input
          {...input}
          value={address[key]}
          required={key !== 'line2'}
          onChange={(event) => onChange(key, event.target.value)}
          className="field text-base"
        />
      </label>)}
      <label className="inline-flex min-h-11 items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" checked={address.isDefault} onChange={(event) => onChange('isDefault', event.target.checked)} className="size-4 accent-maroon" />
        Save as my default delivery address
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" className="min-h-11 rounded-full bg-gold px-5 font-semibold disabled:opacity-60">{saving ? 'Saving address…' : 'Save address'}</button>
        {onCancel && <button type="button" onClick={onCancel} className="px-3 text-sm font-medium underline underline-offset-4">Cancel</button>}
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
      const result = await storeApi.createOrder({
        addressId: selected._id,
        ...(promo.applied ? { couponCode: promo.applied.code } : {}),
      });
      if (result.data.paymentStatus === 'demo') {
        cart.clear();
        navigate(`/order-success/${result.data._id}`, { replace: true });
      } else navigate(`/payment/${result.data._id}`);
    } catch (reason) {
      if (reason.status === 409) navigate('/cart', { state: { couponCode: promo.applied?.code, checkoutError: reason.message } });
      else setOrderError(reason.message);
    } finally {
      inFlight.current = false;
      setAction(null);
    }
  };
  const summaryItems = cart.items.map((item) => ({
    id: item.id, name: item.product.name, image: item.product.image, color: item.variant.color,
    size: item.variant.size, qty: item.qty, total: item.lineTotal,
  }));

  const checkoutState = { addressId: selected?._id, couponCode: promo.applied?.code };
  return <PurchaseLayout step={1} title="Delivery details" bagState={checkoutState} navigationLocked={Boolean(action)}>
    {loading ? <PageState label="Checking your bag…" /> : loadError ? (
      <PageState type="error" message={loadError} retry={load} />
    ) : !cart.items.length || cart.changes ? (
      <PurchasePanel title={cart.changes ? 'Your bag has changed' : 'Your bag is empty'}>
        <Link to={cart.changes ? '/cart' : '/shop'} className="mt-4 inline-flex min-h-11 items-center rounded-full bg-gold px-5 font-semibold">
          {cart.changes ? 'Review your bag' : 'Continue shopping'}
        </Link>
      </PurchasePanel>
    ) : <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8">
      <div className="min-w-0 space-y-5">
        <PurchaseAccount user={user} action={!disabled && <Link to="/profile" state={{ checkoutState }} className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-maroon underline underline-offset-4">Edit account details</Link>} />
        <PurchasePanel title="Shipping address">
          {addresses.length > 0 && <fieldset disabled={disabled} className="mt-4 space-y-2.5">
            <legend className="sr-only">Select a saved address</legend>
            {addresses.map((item) => {
              const checked = selected?._id === item._id;
              return <label key={item._id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${checked ? 'border-maroon/55 bg-blush/20' : 'border-charcoal/15 hover:bg-cream'}`}>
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
            onChange={(key, value) => setAddress((current) => ({ ...current, [key]: value }))}
            onSave={saveAddress}
            onCancel={addresses.length ? () => { setAddress(blankAddress); setAddressError(''); setShowAddressForm(false); } : undefined}
            disabled={disabled}
            saving={action === 'address'}
            error={addressError}
          /> : <button type="button" disabled={disabled} onClick={() => setShowAddressForm(true)} className="mt-4 min-h-11 rounded-full border border-charcoal/20 px-5 text-sm font-semibold hover:bg-cream disabled:opacity-50">Add another address</button>}
        </PurchasePanel>
      </div>
      <PurchasePanel title="Order summary" sticky>
        <PurchaseItems items={summaryItems} />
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
