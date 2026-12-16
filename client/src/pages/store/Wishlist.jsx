import { useEffect, useRef, useState } from 'react';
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
  return <SavedProducts key={accountId} accountId={accountId} />;
}

function SavedProducts({ accountId }) {
  const wishlist = useAuth((state) => state.user?.wishlist);
  const addItem = useCart((state) => state.addItem);
  const [revision, refresh] = useStoreRefresh();
  const [state, setState] = useState({});
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const pendingRemoval = useRef(new Set());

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
    const line = product._id + ':' + variantId;
    try {
      // Retrying the second half of a move must not increase the bag quantity again.
      if (!pendingRemoval.current.has(line)) {
        await addItem(product._id, variantId);
        pendingRemoval.current.add(line);
      }
      if (useAuth.getState().user?.id !== accountId) return;
      try {
        await storeApi.removeWishlist(product._id);
      } catch {
        refresh();
        throw new Error('Added to your bag. Try again to finish removing this item from your wishlist.');
      }
      pendingRemoval.current.delete(line);
      setState((current) => current.data
        ? { data: current.data.filter((item) => item._id !== product._id) } : current);
      setNotice(`${product.name} moved to your bag.`);
    } finally { setBusy(false); }
  };

  if (state.error) return <PageState type="error" message={state.error} retry={refresh} />;
  if (!state.data) return <PageState label="Loading wishlist…" />;
  return <section className="px-5 py-8 md:px-12">
    <h1 className="font-serif text-4xl">Wishlist</h1>
    {notice && <p role="status" className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-mint/60 px-4 py-2">
      <span className="break-words">{notice}</span>
      <Link to="/cart" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">View bag</Link>
    </p>}
    <div className="mt-7">
      {state.data.length
        ? <RevealProductGrid products={state.data} onMoveToBag={moveToCart} moving={busy} />
        : <PageState type="empty" message="Your saved collection is empty." />}
    </div>
  </section>;
}
