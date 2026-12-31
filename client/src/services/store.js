import { api } from './api';
import { useAuth } from '../store/auth';

// Share overlapping public reads only. A later visit always fetches current stock.
const pending = new Map();
function catalogRequest(path) {
  if (!pending.has(path)) {
    pending.set(path, api(path).finally(() => pending.delete(path)));
  }
  return pending.get(path);
}

async function saveWishlistItem(id, saved) {
  const owner = useAuth.getState().user?.id;
  const result = saved
    ? await api('/wishlist', { method: 'POST', body: { productId: id } })
    : await api(`/wishlist/${id}`, { method: 'DELETE' });
  useAuth.setState((state) => {
    if (!owner || state.user?.id !== owner) return state;
    const wishlist = new Set(state.user.wishlist);
    if (saved) wishlist.add(id);
    else wishlist.delete(id);
    return { user: { ...state.user, wishlist: [...wishlist] } };
  });
  return result;
}

export const storeApi = {
  products: (query = '') => catalogRequest(`/products${query}`),
  categories: () => catalogRequest('/categories'),
  product: (id) => api(`/products/${id}`),
  offer: () => catalogRequest('/offers'),
  cart: () => api('/cart'), addCart: (body) => api('/cart', { method: 'POST', body }), updateCart: (id, body) => api(`/cart/${id}`, { method: 'PUT', body }), removeCart: (id) => api(`/cart/${id}`, { method: 'DELETE' }), mergeCart: (items) => api('/cart/merge', { method: 'POST', body: { items } }), coupon: (code) => api('/cart/coupon', { method: 'POST', body: { code } }),
  guestCart: (items) => {
    const query = new URLSearchParams();
    for (const item of items) query.append('line', `${item.productId}:${item.variantId}:${item.qty}`);
    return api(`/cart/availability?${query}`);
  },
  changePassword: (body) => api('/users/password', { method: 'PUT', body }),
  authorizePhoneChange: (body) => api('/users/phone/authorize', { method: 'POST', body }),
  requestPhoneChangeCode: (body) => api('/users/phone/code', { method: 'POST', body }),
  changePhone: (body) => api('/users/phone', { method: 'PUT', body }),
  wishlist: () => api('/wishlist'), addWishlist: (id) => saveWishlistItem(id, true), removeWishlist: (id) => saveWishlistItem(id, false), profile: (body) => api('/users/profile', { method: 'PUT', body }), addAddress: (body) => api('/users/addresses', { method: 'POST', body }), updateAddress: (id, body) => api(`/users/addresses/${id}`, { method: 'PUT', body }), removeAddress: (id) => api(`/users/addresses/${id}`, { method: 'DELETE' }), review: (id, body) => api(`/products/${id}/reviews`, { method: 'POST', body }),
  orderQuote: (code) => api('/orders/quote' + (code ? '?' + new URLSearchParams({ couponCode: code }) : '')),
  createOrder: (body) => api('/orders', { method: 'POST', body }), createPayment: (body) => api('/payment/create-order', { method: 'POST', body }), verifyPayment: (body) => api('/payment/verify', { method: 'POST', body }), orders: () => api('/orders'), order: (id) => api(`/orders/${id}`), cancelOrder: (id) => api(`/orders/${id}/cancel`, { method: 'PUT' }), requestReturn: (id, body) => api(`/orders/${id}/return`, { method: 'POST', body }),
};
