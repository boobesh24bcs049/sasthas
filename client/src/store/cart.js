import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { storeApi } from '../services/store';
import { useAuth } from './auth';

const maxQuantity = 20;
const maxLines = 50;
const empty = { items: [], subtotal: 0, owner: null, changes: null, demoMode: false };
const guestItems = (items) => (items || []).filter((item) => item.id?.startsWith('local-'));

// Revisit older guest carts safely even if an entry is missing a product or variant.
function restoreGuestItems(items) {
  if (!Array.isArray(items)) return [];
  return items.filter((item) => {
    const product = item?.product;
    const variant = item?.variant;
    return /^[a-f0-9]{24}$/i.test(product?.id) && /^[a-f0-9]{24}$/i.test(variant?.id)
      && item.id === `local-${product.id}-${variant.id}`
      && Number.isInteger(item.qty) && item.qty > 0 && item.qty <= maxQuantity
      && Number.isFinite(item.lineTotal) && typeof product.name === 'string'
      && (!product.image || typeof product.image === 'string');
  }).slice(0, maxLines);
}

function bagSignature(items) {
  return JSON.stringify(items.map(({ id, qty, product, variant }) => [
    id, qty, product.price, variant.id, variant.color, variant.size,
  ]).sort());
}

const accountId = () => {
  const user = useAuth.getState().user;
  return user?.role === 'user' ? user.id : null;
};
const toRequest = (items) => items.map((item) => ({ productId: item.product.id, variantId: item.variant.id, qty: Math.min(item.qty, maxQuantity) }));

function withTotals(items) {
  return { items, subtotal: Math.round(items.reduce((sum, item) => sum + item.lineTotal, 0) * 100) / 100 };
}

let refreshRequest;
let revision = 0;
export const useCart = create(persist((set, get) => ({
  ...empty,
  async addItem(productId, variantId) {
    const owner = accountId();
    if (owner) {
      if (guestItems(get().items).length) await get().refresh();
      if (accountId() !== owner) throw new Error('Your session changed. Try adding this item again.');
      const result = await storeApi.addCart({ productId, variantId, qty: 1 });
      get().accept(result.data, owner);
      return;
    }
    const result = await storeApi.guestCart([{ productId, variantId, qty: 1 }]);
    if (accountId() !== owner) throw new Error('Your session changed. Try adding this item again.');
    const item = result.data.items[0];
    if (!item) throw new Error('This size is no longer available.');
    get().addLocal(item.product, item.variant, result.data.demoMode);
  },
  accept(cart, owner) {
    if (accountId() !== owner) return;
    revision += 1;
    set((state) => ({
      items: cart.items, subtotal: cart.subtotal, owner,
      demoMode: cart.demoMode ?? state.demoMode,
      changes: cart.changes?.removed || cart.changes?.reduced ? cart.changes : state.changes,
    }));
  },
  addLocal(product, variant, demoMode) {
    const items = guestItems(get().items);
    const found = items.find((item) => item.product.id === product.id && item.variant.id === variant.id);
    const qty = (found?.qty || 0) + 1;
    if (qty > Math.min(variant.stock, maxQuantity)) throw new Error('Your bag already has the maximum available quantity for this size.');
    if (!found && items.length >= maxLines) throw new Error('Your bag has reached its item limit.');
    const line = { id: `local-${product.id}-${variant.id}`, product, variant, qty, lineTotal: product.price * qty };
    revision += 1;
    set({ ...withTotals(found ? items.map((item) => item.id === found.id ? line : item) : [...items, line]), owner: null, demoMode });
  },
  updateLocal(itemId, qty) {
    revision += 1;
    set((state) => withTotals(state.items.map((item) => {
      if (item.id !== itemId) return item;
      const nextQty = Math.max(1, Math.min(qty, item.variant.stock, maxQuantity));
      return { ...item, qty: nextQty, lineTotal: item.product.price * nextQty };
    })));
  },
  removeLocal(itemId) {
    revision += 1;
    set((state) => withTotals(state.items.filter((item) => item.id !== itemId)));
  },
  refresh() {
    const owner = accountId();
    if (refreshRequest?.owner === owner && refreshRequest.revision === revision) return refreshRequest.promise;
    const requestedRevision = revision;
    const local = guestItems(get().items).slice(0, maxLines);
    if (!owner && !local.length) return Promise.resolve();
    const request = { owner, revision: requestedRevision };
    request.promise = (owner
      ? local.length ? storeApi.mergeCart(toRequest(local)) : storeApi.cart()
      : storeApi.guestCart(toRequest(local)))
      .then((result) => {
        if (requestedRevision === revision) get().accept(result.data, owner);
      })
      .finally(() => { if (refreshRequest === request) refreshRequest = undefined; });
    refreshRequest = request;
    return request.promise;
  },
  async reviewForCheckout(items, demoMode) {
    const owner = accountId();
    await get().refresh();
    if (owner !== accountId() || get().demoMode !== demoMode || bagSignature(items) !== bagSignature(get().items)) {
      throw Object.assign(new Error('Your bag changed. Review the updated items and total before continuing.'), { status: 409 });
    }
    get().clearChanges();
  },
  loadServer: () => get().refresh(),
  async mergeAndLoad() {
    // A shopper may have updated the bag in another tab while signing in.
    await useCart.persist?.rehydrate();
    return get().refresh();
  },
  clearChanges: () => set({ changes: null }),
  clear() { revision += 1; set(empty); },
}), {
  name: 'sasthas-guest-cart',
  partialize: (state) => withTotals(guestItems(state.items)),
  merge: (saved, current) => ({ ...current, ...withTotals(restoreGuestItems(saved?.items)) }),
}));

useAuth.subscribe((state, previous) => {
  if (state.user?.id === previous.user?.id) return;
  if (useCart.getState().owner) useCart.getState().clear();
});

export function watchGuestCart() {
  function sync(event) {
    if (event.key !== 'sasthas-guest-cart' || accountId()) return;
    revision += 1;
    useCart.persist?.rehydrate();
  }
  window.addEventListener('storage', sync);
  return () => window.removeEventListener('storage', sync);
}
