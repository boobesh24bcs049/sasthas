import { API_URL, CSRF_COOKIE_NAME } from '../config/constants';

function csrfToken() {
  const entry = document.cookie.split(/;\s*/).find((cookie) => cookie.startsWith(`${CSRF_COOKIE_NAME}=`));
  return entry?.slice(CSRF_COOKIE_NAME.length + 1);
}

let provisioning;
async function ensureCsrf() {
  if (!csrfToken()) {
    // Guests also receive a CSRF cookie from /me. Share one request across concurrent writes.
    provisioning ??= api('/auth/me').catch((error) => {
      if (error.status !== 401) throw error;
    }).finally(() => { provisioning = undefined; });
    await provisioning;
  }
  const token = csrfToken();
  if (!token) throw new Error('Please enable cookies and try again.');
  return token;
}

export async function api(path, { method = 'GET', body, headers = {}, formData = false } = {}) {
  const write = !['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase());
  const response = await fetch(`${API_URL}${path}`, {
    method, credentials: 'include',
    headers: {
      ...(body && !formData ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
      ...(write ? { 'X-CSRF-Token': await ensureCsrf() } : {}),
    },
    body: body ? (formData ? body : JSON.stringify(body)) : undefined,
  }).catch(() => {
    throw new Error('Could not reach the store. Check your connection and try again.');
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || payload?.success !== true) {
    // Ask the session endpoint to distinguish expired cookies from bad credentials.
    if (response.status === 401 && path !== '/auth/me' && path !== '/auth/login') {
      window.dispatchEvent(new Event('sasthas:check-session'));
    }
    const message = payload?.message === 'Validation failed' && payload.data?.[0]?.message
      ? payload.data[0].message : payload?.message;
    const error = new Error(message || 'Unexpected server response. Please try again.');
    error.status = response.status;
    throw error;
  }
  return payload;
}
