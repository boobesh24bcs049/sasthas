import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { INR } from '../../config/constants';
import { storeApi } from '../../services/store';
import { useAuth } from '../../store/auth';
import { useCart } from '../../store/cart';

export function Cart() {
  const { user } = useAuth();
  const cart = useCart();
  const [coupon, setCoupon] = useState('');
  const [discount, setDiscount] = useState(null);
  const [notice, setNotice] = useState('');
  const navigate = useNavigate();

  useEffect(() => { if (user) cart.loadServer().catch((error) => setNotice(error.message)); }, [user]);
  const update = async (item, qty) => {
    if (!user) { cart.updateLocal(item.id, qty); return; }
    try { await storeApi.updateCart(item.id, { qty }); await cart.loadServer(); } catch (error) { setNotice(error.message); }
  };
  const remove = async (item) => {
    if (!user) { cart.removeLocal(item.id); return; }
    try { await storeApi.removeCart(item.id); await cart.loadServer(); } catch (error) { setNotice(error.message); }
  };
  const apply = async () => {
    if (!user) return navigate('/login', { state: { from: '/cart' } });
    try { const result = await storeApi.coupon(coupon); setDiscount(result.data); setNotice(result.data.message); } catch (error) { setNotice(error.message); }
  };
  if (!cart.items.length) return <section className="px-5 py-16 text-center"><h1 className="font-serif text-5xl">Your bag is waiting.</h1><p className="mt-3 text-charcoal/70">Find something made for your next occasion.</p><Link to="/shop" className="mt-6 inline-flex rounded-full bg-gold px-6 py-3">Shop the collection</Link></section>;
  const total = cart.subtotal - (discount?.valid ? discount.discount : 0);
  return <section className="px-5 py-8 md:px-12"><h1 className="font-serif text-5xl">Your bag</h1>{notice && <p className="mt-4 rounded-xl bg-sky p-3">{notice}</p>}<div className="mt-7 grid gap-6 lg:grid-cols-[1.5fr_.7fr]"><div className="space-y-3">{cart.items.map((item) => <article key={item.id} className="flex gap-4 rounded-3xl border border-charcoal/10 bg-white p-4"><div className="size-24 shrink-0 rounded-2xl bg-mint/50">{item.product.image && <img src={item.product.image} alt="" className="size-full rounded-2xl object-cover" />}</div><div className="min-w-0 flex-1"><h2 className="font-medium">{item.product.name}</h2><p className="text-sm text-charcoal/65">{item.variant.size} · {item.variant.color}</p><p className="mt-1">{INR.format(item.lineTotal)}</p><div className="mt-3 flex items-center gap-3"><button type="button" disabled={item.qty <= 1} onClick={() => update(item, item.qty - 1)} className="size-9 rounded-full border">−</button><span>{item.qty}</span><button type="button" disabled={item.qty >= item.variant.stock} onClick={() => update(item, item.qty + 1)} className="size-9 rounded-full border">+</button><button type="button" onClick={() => remove(item)} className="ml-auto text-sm text-maroon">Remove</button></div>{!user && <p className="mt-2 text-xs text-charcoal/60">Your bag will be saved to your account when you sign in.</p>}</div></article>)}</div><aside className="h-fit rounded-3xl border border-charcoal/10 bg-white p-5"><h2 className="font-serif text-2xl">Order summary</h2><div className="mt-4 flex gap-2"><input className="field m-0" value={coupon} onChange={(event) => setCoupon(event.target.value)} placeholder="Coupon code" /><button type="button" onClick={apply} className="rounded-full border border-charcoal/20 px-4">Apply</button></div><div className="mt-5 space-y-2 border-t border-charcoal/10 pt-4"><p className="flex justify-between"><span>Subtotal</span><span>{INR.format(cart.subtotal)}</span></p>{discount?.valid && <p className="flex justify-between text-emerald-700"><span>Discount</span><span>−{INR.format(discount.discount)}</span></p>}<p className="flex justify-between font-semibold"><span>Estimated total</span><span>{INR.format(total)}</span></p></div><button type="button" onClick={() => navigate('/checkout', { state: { couponCode: discount?.valid ? discount.code : coupon.trim() } })} className="mt-5 min-h-12 w-full rounded-full bg-gold font-medium">Proceed to checkout</button></aside></div></section>;
}
