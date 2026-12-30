import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { PasswordForm } from '../../components/store/PasswordForm';
import { PageState } from '../../components/common/PageState';
import { AddressFields, blankAddress, DeliveryAddress } from '../../components/store/PurchaseLayout';
import { ShopDialog } from '../../components/store/ShopDialog';
import { StoreIcon } from '../../components/store/StoreIcon';
import { useAuth } from '../../store/auth';
import { storeApi } from '../../services/store';

const actionStyle = 'min-h-11 rounded-full bg-gold px-5 font-semibold disabled:opacity-50';
const rowStyle = 'flex w-full min-w-0 items-center gap-4 px-4 py-4 text-left transition-colors hover:bg-mint/30 sm:px-5';

function AccountAction({ icon, title, description }) {
  return <>
    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-mint/40"><StoreIcon name={icon} /></span>
    <span className="min-w-0 flex-1">
      <span className="block font-medium">{title}</span>
      <span className="block text-sm text-charcoal/70">{description}</span>
    </span>
    <StoreIcon name="arrow" className="size-5 shrink-0" />
  </>;
}

export function Profile() {
  const { user, ready, passwordChanged } = useAuth();
  const location = useLocation();
  if (!ready) return <PageState label="Loading your account…" />;
  if (user?.role !== 'user') return <Navigate to="/login" replace state={{ from: '/profile', passwordChanged }} />;
  return <AccountDetails key={user.id} user={user} checkoutState={location.state?.checkoutState} />;
}

function AccountDetails({ user, checkoutState }) {
  const logout = useAuth((state) => state.logout);
  const [name, setName] = useState(user.name || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [panel, setPanel] = useState(null);
  const [address, setAddress] = useState(blankAddress);
  const [addressOpen, setAddressOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [removing, setRemoving] = useState(null);
  const addressForm = useRef(null);
  const [busy, setBusy] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const inFlight = useRef(false);
  const phoneChanged = phone.trim() !== (user.phone || '');

  useEffect(() => {
    if (addressOpen) addressForm.current?.querySelector('input')?.focus();
  }, [addressOpen, editingAddressId]);

  const updateAccount = (data) => {
    useAuth.setState((state) => state.user?.id === user.id ? { user: { ...state.user, ...data } } : state);
  };
  const run = async (action, task) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(action);
    setFeedback(null);
    try {
      const message = await task();
      if (message) setFeedback({ action, message });
    } catch (error) {
      setFeedback({ action, message: error.message, error: true });
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  };

  const resetAddress = () => {
    setEditingAddressId(null);
    setAddress(blankAddress);
    setAddressOpen(false);
  };
  const save = (event) => {
    event.preventDefault();
    run('account', async () => {
      const result = await storeApi.profile({
        name: name.trim(),
        ...(phoneChanged && { phone: phone.trim(), currentPassword }),
      });
      updateAccount(result.data);
      setName(result.data.name);
      setPhone(result.data.phone || '');
      setCurrentPassword('');
      setPanel(null);
      return result.message;
    });
  };
  const saveAddress = (event) => {
    event.preventDefault();
    run('address', async () => {
      const result = editingAddressId
        ? await storeApi.updateAddress(editingAddressId, address)
        : await storeApi.addAddress(address);
      updateAccount({ addresses: result.data });
      resetAddress();
      return result.message;
    });
  };
  const editAddress = (item) => {
    setFeedback(null);
    setEditingAddressId(item._id);
    setAddress(Object.fromEntries(Object.keys(blankAddress).map((key) => [key, item[key] ?? blankAddress[key]])));
    setAddressOpen(true);
  };
  const removeAddress = (id) => run('remove', async () => {
    const result = await storeApi.removeAddress(id);
    updateAccount({ addresses: result.data });
    if (editingAddressId === id) resetAddress();
    setRemoving(null);
    return result.message;
  });

  const message = feedback && <p role={feedback.error ? 'alert' : 'status'}
    className={`mt-3 rounded-lg p-3 ${feedback.error ? 'bg-maroon/10 text-maroon' : 'bg-mint/60'}`}>{feedback.message}</p>;
  const addresses = user.addresses || [];
  const defaultAddress = addresses.find((item) => item.isDefault);
  const openPanel = (next) => {
    setFeedback(null);
    setName(user.name || '');
    setPhone(user.phone || '');
    setCurrentPassword('');
    resetAddress();
    setRemoving(null);
    setPanel(next);
  };
  const closePanel = () => {
    if (busy) return;
    resetAddress();
    setRemoving(null);
    setFeedback(null);
    setPanel(null);
  };
  return <section className="mx-auto max-w-4xl px-4 py-5 [overflow-wrap:anywhere] sm:px-6 sm:py-7">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="font-serif text-3xl sm:text-4xl">My account</h1>
      <button type="button" disabled={Boolean(busy)} onClick={() => run('logout', logout)} className="min-h-11 rounded-full border border-charcoal/20 px-4 text-maroon disabled:opacity-50">{busy === 'logout' ? 'Signing out…' : 'Sign out'}</button>
    </header>
    {checkoutState && <Link to="/checkout" state={checkoutState} className="inline-flex min-h-11 items-center font-medium text-maroon underline underline-offset-4">Back to delivery</Link>}
    {!panel && message}
    <div className="mt-4 grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-gold/40 bg-white p-4 sm:p-5">
        <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-peach/50 font-serif text-2xl">{user.name?.trim().charAt(0).toUpperCase() || 'S'}</span>
        <div className="min-w-0 flex-1"><p className="break-words font-semibold">{user.name}</p><p className="break-words text-charcoal/75">{user.phone || 'Add a phone number'}</p></div>
        <button type="button" onClick={() => openPanel('account')} className="min-h-11 shrink-0 rounded-full border border-charcoal/20 px-4 font-medium" aria-label="Edit account details" aria-haspopup="dialog">Edit</button>
      </div>
      <div className="overflow-hidden rounded-2xl border border-charcoal/10 bg-white">
        <Link to="/orders" aria-label="View your orders" className={rowStyle}><AccountAction icon="bag" title="My orders" description="Track orders and view purchases" /></Link>
        <button type="button" onClick={() => openPanel('addresses')} aria-haspopup="dialog" className={rowStyle + ' border-t border-charcoal/10'}>
          <AccountAction icon="pin" title="Saved addresses" description={addresses.length ? `${addresses.length} saved${defaultAddress ? ' · Default in ' + defaultAddress.city : ''}` : 'Add a delivery address'} />
        </button>
        <button type="button" onClick={() => openPanel('password')} aria-haspopup="dialog" className={rowStyle + ' border-t border-charcoal/10'}>
          <AccountAction icon="lock" title="Change password" description="Manage your sign-in password" />
        </button>
      </div>
    </div>

    {panel === 'account' && <ShopDialog title="Account details" onClose={closePanel}>
      <form onSubmit={save} className="mt-4">
        <fieldset disabled={Boolean(busy)} className="grid min-w-0 gap-4 sm:grid-cols-2">
          <label className="block min-w-0 text-sm font-medium">Name<input className="field" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={100} required /></label>
          <label className="block min-w-0 text-sm font-medium">Phone number
            <input className="field" type="tel" autoComplete="tel" value={phone} onChange={(event) => {
              setPhone(event.target.value);
              if (event.target.value.trim() === (user.phone || '')) setCurrentPassword('');
            }}
              minLength={7} maxLength={25} required />
          </label>
          {!user.phone && <p className="text-sm text-charcoal/75 sm:col-span-2">Add your phone number to sign in again later.</p>}
          {phoneChanged && <label className="block min-w-0 text-sm font-medium sm:col-span-2">Current password to change your phone number
            <input className="field" type="password" autoComplete="current-password" value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)} maxLength={128} required />
          </label>}
          <div className="sm:col-span-2"><button type="submit" className={actionStyle}>{busy === 'account' ? 'Saving…' : 'Save account details'}</button></div>
        </fieldset>
      </form>
      {feedback?.action === 'account' && message}
    </ShopDialog>}

    {panel === 'addresses' && <ShopDialog title={removing ? 'Remove this address?' : addressOpen ? editingAddressId ? 'Edit address' : 'Add an address' : 'Saved delivery addresses'} onClose={closePanel}>
      {!addressOpen && !removing && <>
      <button type="button" disabled={Boolean(busy)} onClick={() => {
        setFeedback(null);
        setAddressOpen(true);
      }} className="min-h-11 rounded-full border border-charcoal/20 px-5 font-medium">Add an address</button>
      <div className="mt-4 space-y-3">
        {!user.addresses?.length && <p className="text-sm text-charcoal/75">No saved addresses yet.</p>}
        {user.addresses?.map((item) => <article key={item._id} className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-charcoal/15 p-4">
          <div className="min-w-0">
            <p className="mb-1 break-words font-semibold">{item.label}{item.isDefault && <span className="ml-2 rounded-full bg-mint px-2 py-1 text-xs">Default</span>}</p>
            <DeliveryAddress address={item} />
          </div>
          <div className="flex gap-2 text-sm">
            <button type="button" disabled={Boolean(busy)} onClick={() => editAddress(item)} className="px-2 underline">Edit</button>
            <button type="button" disabled={Boolean(busy)} onClick={() => { setFeedback(null); setRemoving(item); }} className="px-2 text-maroon underline">Remove</button>
          </div>
        </article>)}
      </div>
      </>}
      {removing && <div>
        <DeliveryAddress address={removing} />
        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <button disabled={Boolean(busy)} onClick={() => { setRemoving(null); setFeedback(null); }} className="px-3 underline">Keep address</button>
          <button disabled={Boolean(busy)} onClick={() => removeAddress(removing._id)} className="rounded-full bg-maroon px-4 font-medium text-white disabled:opacity-50">
            {busy ? 'Removing…' : 'Remove address'}
          </button>
        </div>
      </div>}
      {addressOpen && <form ref={addressForm} onSubmit={saveAddress}>
        <fieldset disabled={Boolean(busy)} className="mt-3 grid min-w-0 gap-4 sm:grid-cols-2">
          <AddressFields address={address} onChange={(key, value) => setAddress((previous) => ({ ...previous, [key]: value }))} />
          <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" className="accent-maroon" checked={address.isDefault} onChange={(event) => setAddress({ ...address, isDefault: event.target.checked })} /> Make this my default delivery address
          </label>
          <div className="flex flex-wrap gap-3 sm:col-span-2">
            <button type="submit" className={actionStyle}>{busy === 'address' ? 'Saving…' : editingAddressId ? 'Update address' : 'Save address'}</button>
            <button type="button" onClick={() => { resetAddress(); setFeedback(null); }} className="rounded-full border border-charcoal/20 px-5">Cancel</button>
          </div>
        </fieldset>
      </form>}
      {message}
    </ShopDialog>}
    {panel === 'password' && <PasswordForm onClose={closePanel} />}
  </section>;
}
