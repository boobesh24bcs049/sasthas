import { api } from './api';
function normalizeAdminIds(value) {
  if (Array.isArray(value)) return value.map(normalizeAdminIds);
  if (!value || typeof value !== 'object') return value;
  const normalized = Object.fromEntries(Object.entries(value).map(([key, child]) => [key, normalizeAdminIds(child)]));
  if (normalized._id && !normalized.id) normalized.id = String(normalized._id);
  delete normalized._id;
  return normalized;
}
const adminApi = async (path, options) => normalizeAdminIds(await api(path, options));
export const admin = {
  customer: (id) => adminApi(`/admin/customers/${id}`),
  stats: () => adminApi('/admin/stats'), products: (query = '') => adminApi(`/admin/products${query}`), getProduct: (id) => adminApi(`/admin/products/${id}`), product: (id, body) => adminApi(`/admin/products/${id}`, { method: 'PUT', body }), createProduct: (body) => adminApi('/admin/products', { method: 'POST', body }), deleteProduct: (id) => adminApi(`/admin/products/${id}`, { method: 'DELETE' }), restock: (id, body) => adminApi(`/admin/products/${id}/restock`, { method: 'POST', body }),
  categories: () => adminApi('/admin/categories'), createCategory: (body) => adminApi('/admin/categories', { method: 'POST', body }), updateCategory: (id, body) => adminApi(`/admin/categories/${id}`, { method: 'PUT', body }), deleteCategory: (id) => adminApi(`/admin/categories/${id}`, { method: 'DELETE' }),
  coupons: () => adminApi('/admin/coupons'), createCoupon: (body) => adminApi('/admin/coupons', { method: 'POST', body }), updateCoupon: (id, body) => adminApi(`/admin/coupons/${id}`, { method: 'PUT', body }), deleteCoupon: (id) => adminApi(`/admin/coupons/${id}`, { method: 'DELETE' }),
  shipping: () => adminApi('/admin/shipping'), updateShipping: (body) => adminApi('/admin/shipping', { method: 'PUT', body }),
  orders: (query = '') => adminApi(`/admin/orders${query}`), order: (id) => adminApi(`/admin/orders/${id}`), updateOrder: (id, body) => adminApi(`/admin/orders/${id}/status`, { method: 'PUT', body }), decideReturn: (id, body) => adminApi(`/admin/orders/${id}/return`, { method: 'PUT', body }), refund: (id) => adminApi(`/admin/orders/${id}/refund`, { method: 'POST' }), customers: (query = '') => adminApi(`/admin/customers${query}`),
  upload: (file) => { const body = new FormData(); body.append('file', file); return adminApi('/admin/products/upload', { method: 'POST', body, formData: true }); },
};
