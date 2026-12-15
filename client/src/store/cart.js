import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { storeApi } from '../services/store';

const withTotals = (items) => ({ items, subtotal: items.reduce((sum, item) => sum + item.lineTotal, 0) });

export const useCart = create(persist((set, get) => ({
  items: [],
  subtotal: 0,
  server: false,
  setCart: (cart, server = false) => set({ ...cart, server }),
  addLocal: (product, variant, qty = 1) => set((state) => {
    const found = state.items.find((item) => item.product.id === product.id && item.variant.id === variant.id);
    const items = found
      ? state.items.map((item) => item.id === found.id ? { ...item, qty: Math.min(item.qty + qty, variant.stock), lineTotal: product.price * Math.min(item.qty + qty, variant.stock) } : item)
      : [...state.items, { id: `local-${product.id}-${variant.id}`, product, variant, qty, lineTotal: product.price * qty }];
    return withTotals(items);
  }),
  updateLocal: (itemId, qty) => set((state) => {
    const items = state.items.map((item) => {
      if (item.id !== itemId) return item;
      const nextQty = Math.max(1, Math.min(qty, item.variant.stock));
      return { ...item, qty: nextQty, lineTotal: item.product.price * nextQty };
    });
    return withTotals(items);
  }),
  removeLocal: (itemId) => set((state) => withTotals(state.items.filter((item) => item.id !== itemId))),
  async loadServer() { const result = await storeApi.cart(); set({ ...result.data, server: true }); },
  async mergeAndLoad() {
    const local = get().items.filter((item) => item.id.startsWith('local-')).map((item) => ({ productId: item.product.id, variantId: item.variant.id, qty: item.qty }));
    if (local.length) await storeApi.mergeCart(local);
    await get().loadServer();
  },
  clear() { set({ items: [], subtotal: 0, server: false }); },
}), { name: 'sasthas-guest-cart' }));
