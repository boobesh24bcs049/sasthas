import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { BRAND_NAME } from '../../config/constants';
import { useAuth } from '../../store/auth';

export function AdminLogin() {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const login = useAuth((state) => state.login); const refresh = useAuth((state) => state.refresh); const user = useAuth((state) => state.user); const ready = useAuth((state) => state.ready); const navigate = useNavigate();
  useEffect(() => { if (!ready) refresh(); }, [ready, refresh]);
  if (!ready) return <main className="grid min-h-[100dvh] place-items-center bg-cream"><p role="status">Checking admin session…</p></main>;
  if (user?.role === 'admin') return <Navigate to="/admin" replace />;
  const submit = async (event) => { event.preventDefault(); setBusy(true); setError(''); try { await login(email, password, { adminOnly: true }); navigate('/admin'); } catch (reason) { setError(reason.message); } finally { setBusy(false); } };
  return <main className="grid min-h-[100dvh] place-items-center bg-cream p-5"><form onSubmit={submit} className="w-full max-w-md rounded-[2rem] border border-gold/50 bg-white p-7 shadow-sm"><div className="mb-7 text-center"><span className="mx-auto grid size-12 place-items-center rounded-full bg-charcoal font-serif text-xl text-gold">S</span><h1 className="mt-3 font-serif text-3xl">{BRAND_NAME} Admin</h1><p className="mt-1 text-charcoal/70">Manage the boutique with care.</p></div>{error && <p className="mb-4 rounded-xl bg-maroon/10 p-3 text-sm text-maroon">{error}</p>}<label className="block text-sm font-medium">Email<input autoComplete="username" className="mt-1 w-full rounded-xl border border-charcoal/20 p-3 text-base" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label><label className="mt-4 block text-sm font-medium">Password<input autoComplete="current-password" className="mt-1 w-full rounded-xl border border-charcoal/20 p-3 text-base" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label><button disabled={busy} className="mt-6 min-h-11 w-full rounded-full bg-gold font-medium disabled:opacity-60">{busy ? 'Signing in…' : 'Sign in'}</button></form></main>;
}
