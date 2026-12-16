import { API_URL } from '../config/constants';

function csrfToken() { return document.cookie.split('; ').find((entry) => entry.startsWith('csrf='))?.split('=')[1]; }
export async function api(path, { method = 'GET', body, headers = {}, formData = false } = {}) {
  const response = await fetch(`${API_URL}${path}`, { method, credentials: 'include', headers: { ...(body && !formData ? { 'Content-Type': 'application/json' } : {}), ...(method !== 'GET' ? { 'X-CSRF-Token': csrfToken() || '' } : {}), ...headers }, body: body ? (formData ? body : JSON.stringify(body)) : undefined });
  const payload = await response.json().catch(() => ({ success: false, message: 'Unexpected server response' }));
  if (!response.ok) {
    const error = new Error(payload.message || 'Request failed');
    error.status = response.status;
    throw error;
  }
  return payload;
}
