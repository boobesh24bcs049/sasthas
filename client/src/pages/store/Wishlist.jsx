import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageState } from '../../components/common/PageState';
import { RevealProductGrid } from '../../components/store/RevealProductGrid';
import { useStoreRefresh } from '../../hooks/useStoreRefresh';
import { storeApi } from '../../services/store';
import { useAuth } from '../../store/auth';
import { useCart } from '../../store/cart';

export function Wishlist() {
  const { user, ready } = useAuth();
  const accountId = user?.role === 'user' ? user.id : null;
  if (!ready) return <PageState label="Loading wishlist…" />;
  if (!accountId) return <section className="px-5 py-16 text-center">
    <h1 className="font-serif text-4xl">Your saved pieces</h1>
    <p className="mt-3">Sign in to save the looks you love.</p>
    <Link to="/login" state={{ from: '/wishlist' }} className="mt-6 inline-flex rounded-full bg-gold px-6 py-3">Sign in</Link>
  </section>;
  return <SavedProducts key={accountId} />;
}

function SavedProducts() {
  const wishlist = useAuth((state) => state.user?.wishlist);
  const addItem = useCart((state) => state.addItem);
  const [revision, refresh] = useStoreRefresh();
  const [state, setState] = useState({});
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    storeApi.wishlist()
      .then(({ data }) => { if (current) setState({ data }); })
      .catch((reason) => { if (current) setState({ error: reason.message }); });
    return () => { current = false; };
  }, [revision, wishlist]);

  const moveToCart = async (product, variantId) => {
    if (busy) return;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      await addItem(product._id, variantId);
      await storeApi.removeWishlist(product._id);
      setNotice(`${product.name} moved to your bag.`);
    } catch (reason) { setError(reason.message); refresh(); }
    finally { setBusy(false); }
  };

  if (state.error) return <PageState type="error" message={state.error} retry={refresh} />;
  if (!state.data) return <PageState label="Loading wishlist…" />;
  return <section className="px-5 py-8 md:px-12">
    <h1 className="font-serif text-4xl">Wishlist</h1>
    {notice && <p role="status" className="mt-4 rounded-xl bg-sky p-3">{notice}</p>}
    {error && <p role="alert" className="mt-4 rounded-xl bg-maroon/10 p-3 text-maroon">{error}</p>}
    {state.data.length ? <div className="mt-7"><RevealProductGrid products={state.data} renderAfter={(product) => {
      const available = product.variants.filter((variant) => variant.isActive && variant.stock > 0);
      if (!available.length) return <p className="py-2 text-sm text-charcoal/70">Sold out</p>;
      if (available.length > 1) return <Link to={`/product/${product.slug}`} className="inline-flex min-h-11 items-center underline">Choose color and size</Link>;
      return <button type="button" disabled={busy} onClick={() => moveToCart(product, available[0]._id)} className="min-h-11 w-full rounded-full border border-charcoal/20 bg-white px-3 text-sm disabled:opacity-50">Move to bag</button>;
    }} /></div> : <PageState type="empty" message="Your saved collection is empty." />}
  </section>;
}
