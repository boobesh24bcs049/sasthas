import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageState } from '../../components/common/PageState';
import { RevealProductGrid } from '../../components/store/RevealProductGrid';
import { storeApi } from '../../services/store';
import { useAuth } from '../../store/auth';
import { useCart } from '../../store/cart';

export function Wishlist() {
  const user = useAuth((state) => state.user);
  const cart = useCart();
  const [state, setState] = useState({ loading: Boolean(user) });
  const [notice, setNotice] = useState('');
  const load = () => { if (!user) return; setState({ loading: true }); storeApi.wishlist().then((result) => setState({ data: result.data })).catch((error) => setState({ error: error.message })); };
  useEffect(load, [user]);
  const moveToCart = async (product) => {
    const variant = product.variants?.find((item) => item.isActive && item.stock > 0);
    if (!variant) { setNotice(`${product.name} is currently unavailable.`); return; }
    try {
      await storeApi.addCart({ productId: product._id, variantId: variant._id, qty: 1 });
      await storeApi.removeWishlist(product._id);
      await cart.loadServer();
      setNotice(`${product.name} was moved to your bag.`);
      load();
    } catch (error) { setNotice(error.message); }
  };
  if (!user) return <section className="px-5 py-16 text-center"><h1 className="font-serif text-5xl">Your saved pieces</h1><p className="mt-3">Sign in to save the looks you love.</p><Link to="/login" className="mt-6 inline-flex rounded-full bg-gold px-6 py-3">Sign in</Link></section>;
  if (state.loading || (!state.error && !state.data)) return <PageState />;
  if (state.error) return <PageState type="error" message={state.error} retry={load} />;
  return <section className="px-5 py-8 md:px-12"><h1 className="font-serif text-5xl">Wishlist</h1>{notice && <p className="mt-4 rounded-xl bg-sky p-3">{notice}</p>}{state.data.length > 0 && <div className="mt-7"><RevealProductGrid products={state.data.map((product) => ({ ...product, id: product._id }))} className="grid grid-cols-2 gap-4 md:grid-cols-4" renderAfter={(product) => <button type="button" onClick={() => moveToCart(product)} className="mt-1 min-h-11 w-full rounded-full border border-charcoal/20 bg-white px-3 text-sm font-medium hover:bg-mint/40">Move to bag</button>} /></div>}{!state.data.length && <PageState type="empty" message="Your saved collection is empty." />}</section>;
}
