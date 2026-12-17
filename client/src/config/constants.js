export const BRAND_NAME = 'Sasthas';
export const BRAND_MOTTO = 'Ready to wear';
export const API_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');
export function mediaUrl(src) {
  return src?.startsWith('/api/images/') || src?.startsWith('/api/models/') ? API_URL + src.slice(4) : src;
}
export { mediaUrl as imageUrl };
export const CSRF_COOKIE_NAME = import.meta.env.VITE_CSRF_COOKIE_NAME || 'csrf';
export const RAZORPAY_KEY_ID = import.meta.env.VITE_RAZORPAY_KEY_ID || '';
export function checkoutKey(key) {
  if (!key || (RAZORPAY_KEY_ID && key !== RAZORPAY_KEY_ID)) return null;
  return key;
}
export const INR = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 });
