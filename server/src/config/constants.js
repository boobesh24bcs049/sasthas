export const BRAND_NAME = 'Sasthas';
export const AUTH_COOKIE_NAME = 'sasthas_auth';
export const DEFAULT_CSRF_COOKIE_NAME = 'csrf';
export const USER_ROLES = Object.freeze({ USER: 'user', ADMIN: 'admin' });
export const ORDER_STATUSES = Object.freeze([
  'placed', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivery_failed', 'delivered', 'return_requested', 'returned', 'cancelled',
]);
export const UNDISPATCHED_ORDER_STATUSES = Object.freeze(['placed', 'confirmed', 'packed']);
export const CUSTOMER_CANCELLABLE_ORDER_STATUSES = Object.freeze(['placed', 'confirmed']);
export const ADMIN_CANCELLABLE_ORDER_STATUSES = Object.freeze([...UNDISPATCHED_ORDER_STATUSES, 'delivery_failed']);
export const LOW_STOCK_THRESHOLD = 5;
export const MAX_CART_QUANTITY = 20;
export const MAX_CART_LINES = 50;
