import { create } from 'zustand';
import { api } from '../services/api';

let sessionRequest;
const sessionChannel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('sasthas-session') : null;

// Other tabs use the same cookies. Rebuild their account and guest bag state
// together, after the signing-in tab has finished merging any guest items.
export function announceSessionChange() {
  sessionChannel?.postMessage('changed');
}

export function watchSession() {
  const check = () => useAuth.getState().refresh();
  const restored = (event) => { if (event.persisted) check(); };
  const changed = () => window.location.reload();
  window.addEventListener('sasthas:check-session', check);
  window.addEventListener('pageshow', restored);
  sessionChannel?.addEventListener('message', changed);
  check();
  return () => {
    window.removeEventListener('sasthas:check-session', check);
    window.removeEventListener('pageshow', restored);
    sessionChannel?.removeEventListener('message', changed);
  };
}

export const useAuth = create((set) => ({
  user: null,
  ready: false,
  sessionError: '',
  expired: false,
  passwordChanged: false,
  async refresh() {
    if (sessionRequest) return sessionRequest;
    const previous = useAuth.getState().user;
    set({ sessionError: '' });
    sessionRequest = api('/auth/me')
      .then(({ data }) => {
        if (previous === useAuth.getState().user) set({ user: data, ready: true, expired: false });
      })
      .catch((reason) => {
        if (previous !== useAuth.getState().user) return;
        if (reason.status === 401) set({ user: null, ready: true, expired: Boolean(previous) });
        else set({ sessionError: 'We couldn’t check your account. Please try again.' });
      })
      .finally(() => { sessionRequest = undefined; });
    return sessionRequest;
  },
  async login(phone, password) {
    await sessionRequest;
    const result = await api('/auth/login', {
      method: 'POST',
      body: { phone, password },
    });
    set({ user: result.data, ready: true, passwordChanged: false, expired: false });
    if (result.data.role === 'admin') announceSessionChange();
    return result.data;
  },
  async requestSignupCode(phone) {
    const { data } = await api('/auth/register/code', {
      method: 'POST',
      body: { phone: phone.trim() },
    });
    return data;
  },
  async register({ name, phone, password, challengeId, code }) {
    await sessionRequest;
    const result = await api('/auth/register', {
      method: 'POST',
      body: { name: name.trim(), phone: phone.trim(), password, challengeId, code },
    });
    set({ user: result.data, ready: true, passwordChanged: false, expired: false });
    return result.data;
  },
  async logout() {
    await api('/auth/logout', { method: 'POST' });
    set({ user: null, ready: true, expired: false });
    announceSessionChange();
  },
}));
