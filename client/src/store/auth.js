import { create } from 'zustand';
import { api } from '../services/api';

export const useAuth = create((set) => ({
  user: null,
  ready: false,
  async refresh() {
    try { const result = await api('/auth/me'); set({ user: result.data, ready: true }); }
    catch { set({ user: null, ready: true }); }
  },
  async login(identifier, password, { adminOnly = false } = {}) {
    // GET /me provisions the double-submit CSRF cookie for first-time visitors.
    await api('/auth/me').catch(() => null);
    const result = await api('/auth/login', { method: 'POST', body: { email: identifier, password } });
    if (adminOnly && result.data.role !== 'admin') {
      await api('/auth/logout', { method: 'POST' });
      throw new Error('This account is not an administrator');
    }
    set({ user: result.data, ready: true });
    return result.data;
  },
  async register({ name, email, phone, password }) {
    await api('/auth/me').catch(() => null);
    const result = await api('/auth/register', {
      method: 'POST',
      body: { name: name.trim(), email: email.trim(), phone: phone.trim() || undefined, password },
    });
    set({ user: result.data, ready: true });
    return result.data;
  },
  async logout() { await api('/auth/logout', { method: 'POST' }); set({ user: null, ready: true }); },
}));
