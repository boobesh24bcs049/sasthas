import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { INR } from '../../config/constants';
import { storeApi } from '../../services/store';
import { useAuth } from '../../store/auth';
import { useCart } from '../../store/cart';

const blankAddress = { label: 'Home', fullName: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '', isDefault: false };

export function Checkout() {
  const { user, ready, refresh } = useAuth();
  const cart = useCart();
  const [addressId, setAddressId] = useState('');
  const [address, setAddress] = useState(blankAddress);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponPreview, setCouponPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!ready) refresh();
  }, [ready, refresh]);
  useEffect(() => {
    if (!user) return;
    if (location.state?.couponCode) setCouponCode(location.state.couponCode);
    storeApi.cart().then((result) => {
      cart.setCart(result.data, true);
      setLoading(false);
    }).catch((reason) => {
      setError(reason.message);
      setLoading(false);
    });
  }, [user]);
  useEffect(() => {
    if (!addressId && user?.addresses?.length) {
      const preferred = user.addresses.find((item) => item.isDefault) || user.addresses[0];
      setAddressId(preferred._id);
    }
  }, [user, addressId]);

  if (ready && !user) return <Navigate to="/login" replace state={{ from: '/checkout' }} />;
  if (loading || !ready) return <div role="status" className="px-5 py-12">Loading checkout…</div>;
  if (!cart.items.length) return <section className="px-5 py-12"><h1 className="font-serif text-4xl">Your bag is empty</h1><Link to="/shop" className="mt-4 inline-block underline">Continue shopping</Link></section>;

  const saveAddress = async (event) => {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      const result = await storeApi.addAddress(address);
      const updatedAddresses = result.data;
      useAuth.setState((state) => ({ user: { ...state.user, addresses: updatedAddresses } }));
      const added = updatedAddresses.find((item) => item.label === address.label && item.fullName === address.fullName && item.pincode === address.pincode) || updatedAddresses[updatedAddresses.length - 1];
      setAddressId(added?._id || '');
      setAddress(blankAddress);
      setShowAddressForm(false);
    } catch (reason) { setError(reason.message); }
    finally { setBusy(false); }
  };

  const continueToPayment = async () => {
    if (!addressId) return setError('Select a delivery address to continue.');
    setBusy(true); setError('');
    try {
      const result = await storeApi.createOrder({ addressId, ...(couponCode.trim() ? { couponCode: couponCode.trim() } : {}) });
      navigate(`/payment/${result.data._id}`);
    } catch (reason) { setError(reason.message); }
    finally { setBusy(false); }
  };

  const previewCoupon = async () => {
    if (!couponCode.trim()) return setError('Enter a coupon code first.');
    setError('');
    try {
      const result = await storeApi.coupon(couponCode.trim());
      setCouponPreview(result.data);
      if (!result.data.valid) setError(result.data.message || 'This coupon is not available for your bag.');
    } catch (reason) { setCouponPreview(null); setError(reason.message); }
  };

  const updateAddress = (key, value) => setAddress((current) => ({ ...current, [key]: value }));
  const selectedAddress = user.addresses?.find((item) => item._id === addressId);

  return <section className="px-5 py-8 md:px-12">
    <Link to="/cart" className="text-sm underline">← Back to bag</Link>
    <p className="mt-4 text-sm uppercase tracking-[.18em] text-walnut">Checkout · Step 1 of 2</p>
    <h1 className="mt-1 font-serif text-5xl">Delivery address</h1>
    {error && <p role="alert" className="mt-4 rounded-xl bg-maroon/10 p-3 text-maroon">{error}</p>}
    <div className="mt-7 grid gap-6 lg:grid-cols-[1.2fr_.8fr]">
      <div className="space-y-4">
        <section className="rounded-3xl border border-charcoal/10 bg-white p-5">
          <h2 className="font-serif text-2xl">Choose a saved address</h2>
          {user.addresses?.length ? <div className="mt-4 space-y-3">{user.addresses.map((item) => <label key={item._id} className={`flex cursor-pointer gap-3 rounded-2xl border p-4 ${addressId === item._id ? 'border-gold bg-mint/20' : 'border-charcoal/15'}`}>
            <input type="radio" name="delivery-address" checked={addressId === item._id} onChange={() => setAddressId(item._id)} className="mt-1" />
            <span><strong>{item.label}</strong>{item.isDefault && <span className="ml-2 rounded-full bg-mint px-2 py-1 text-xs">Default</span>}<span className="mt-1 block">{item.fullName} · {item.phone}</span><span className="block text-sm text-charcoal/75">{item.line1}{item.line2 ? `, ${item.line2}` : ''}, {item.city}, {item.state} · {item.pincode}</span></span>
          </label>)}</div> : <p className="mt-3 text-charcoal/70">Add an address to continue. We validate the Indian PIN code format.</p>}
          <button type="button" onClick={() => setShowAddressForm((value) => !value)} className="mt-4 min-h-11 rounded-full border border-charcoal/20 px-5">{showAddressForm ? 'Close address form' : '＋ Add a new address'}</button>
          {showAddressForm && <form onSubmit={saveAddress} className="mt-5 grid gap-3 sm:grid-cols-2">
            <label>Label<input className="field" value={address.label} onChange={(event) => updateAddress('label', event.target.value)} required /></label>
            <label>Full name<input className="field" value={address.fullName} onChange={(event) => updateAddress('fullName', event.target.value)} required /></label>
            <label>Phone<input className="field" inputMode="tel" value={address.phone} onChange={(event) => updateAddress('phone', event.target.value)} required /></label>
            <label>Address line 1<input className="field" value={address.line1} onChange={(event) => updateAddress('line1', event.target.value)} required /></label>
            <label>Address line 2<input className="field" value={address.line2} onChange={(event) => updateAddress('line2', event.target.value)} /></label>
            <label>City<input className="field" value={address.city} onChange={(event) => updateAddress('city', event.target.value)} required /></label>
            <label>State<input className="field" value={address.state} onChange={(event) => updateAddress('state', event.target.value)} required /></label>
            <label>6-digit PIN code<input className="field" inputMode="numeric" pattern="[0-9]{6}" maxLength="6" value={address.pincode} onChange={(event) => updateAddress('pincode', event.target.value)} required /></label>
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={address.isDefault} onChange={(event) => updateAddress('isDefault', event.target.checked)} /> Save as default address</label>
            <button disabled={busy} className="min-h-11 rounded-full bg-gold px-5 sm:col-span-2">{busy ? 'Saving…' : 'Save address'}</button>
          </form>}
        </section>
        {selectedAddress && <section className="rounded-3xl border border-charcoal/10 bg-white p-5"><h2 className="font-serif text-2xl">Delivery check</h2><p className="mt-2">The 6-digit PIN code format is valid: {selectedAddress.pincode}.</p><p className="mt-1 text-sm text-charcoal/70">Live courier serviceability checking is not connected yet.</p></section>}
      </div>
      <aside className="h-fit rounded-3xl border border-charcoal/10 bg-white p-5">
        <h2 className="font-serif text-2xl">Bag summary</h2>
        <ul className="mt-4 space-y-3">{cart.items.map((item) => <li key={item.id} className="flex justify-between gap-3 text-sm"><span>{item.product.name} · {item.variant.size} × {item.qty}</span><span>{INR.format(item.lineTotal)}</span></li>)}</ul>
        <div className="mt-5 border-t border-charcoal/10 pt-4"><label className="block text-sm font-medium" htmlFor="checkout-coupon">Coupon code</label><div className="mt-2 flex gap-2"><input id="checkout-coupon" className="field m-0" value={couponCode} onChange={(event) => { setCouponCode(event.target.value); setCouponPreview(null); }} /><button type="button" onClick={previewCoupon} className="min-h-11 shrink-0 rounded-full border border-charcoal/20 px-4">Apply</button></div>{couponPreview?.valid && <p role="status" className="mt-2 text-sm">{couponPreview.message}: −{INR.format(couponPreview.discount)}</p>}</div>
        <p className="mt-4 flex justify-between border-t border-charcoal/10 pt-4"><span>Estimated subtotal</span><span>{INR.format(cart.subtotal)}</span></p>
        {couponCode && <p className="mt-2 text-sm text-charcoal/70">Coupon {couponCode} will be revalidated by the server.</p>}
        <p className="mt-3 text-sm text-charcoal/70">Prices, available stock, discount, and shipping are recalculated by the server before payment.</p>
        <button disabled={!addressId || busy} onClick={continueToPayment} className="mt-5 min-h-12 w-full rounded-full bg-gold font-medium disabled:opacity-60">{busy ? 'Checking order…' : 'Review total & continue'}</button>
      </aside>
    </div>
  </section>;
}
