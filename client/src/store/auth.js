import { create } from 'zustand';
import { api } from '../services/api';

let sessionRequest;
export const useAuth = create((set) => ({
  user: null,
  ready: false,
  passwordChanged: false,
  async refresh() {
    sessionRequest ??= api('/auth/me')
      .then(({ data }) => set({ user: data, ready: true }))
      .catch(() => set({ user: null, ready: true }))
      .finally(() => { sessionRequest = undefined; });
    return sessionRequest;
  },
  async login(identifier, password, { adminOnly = false } = {}) {
    await sessionRequest;
    const result = await api('/auth/login', { method: 'POST', body: { email: identifier, password } });
    if (adminOnly && result.data.role !== 'admin') {
      await api('/auth/logout', { method: 'POST' });
      set({ user: null, ready: true });
      throw new Error('This account is not an administrator');
    }
    set({ user: result.data, ready: true, passwordChanged: false });
    return result.data;
  },
  async register({ name, email, phone, password }) {
    await sessionRequest;
    const result = await api('/auth/register', {
      method: 'POST',
      body: { name: name.trim(), email: email.trim(), phone: phone.trim() || undefined, password },
    });
    set({ user: result.data, ready: true, passwordChanged: false });
    return result.data;
  },
  async logout() { await api('/auth/logout', { method: 'POST' }); set({ user: null, ready: true }); },
}));
