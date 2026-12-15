import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuth } from '../../store/auth';
import { useCart } from '../../store/cart';

export function AuthPage({ register = false }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' }); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const auth = useAuth(); const cart = useCart(); const navigate = useNavigate(); const location = useLocation();
  useEffect(() => { auth.refresh(); }, []);
  const submit = async (event) => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      let account;
      if (register) { await auth.refresh(); const result = await api('/auth/register', { method: 'POST', body: { ...form, phone: form.phone.trim() || undefined } }); account = result.data; useAuth.setState({ user: account, ready: true }); }
      else account = await auth.login(form.email, form.password);
      if (account.role === 'admin') { navigate('/admin'); return; }
      await cart.mergeAndLoad(); navigate(location.state?.from || '/shop');
    } catch (reason) { setError(reason.message); } finally { setBusy(false); }
  };
  return <section className="mx-auto max-w-md px-5 py-12"><form onSubmit={submit} className="rounded-[2rem] border border-gold/60 bg-white p-6"><p className="text-sm uppercase tracking-[.2em] text-walnut">Welcome to Sasthas</p><h1 className="mt-2 font-serif text-4xl">{register ? 'Create your account' : 'Sign in'}</h1>{error && <p className="mt-4 rounded-xl bg-maroon/10 p-3 text-maroon">{error}</p>}{register && <label className="mt-5 block">Name<input className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>}<label className="mt-4 block">{register ? 'Email' : 'Email or phone number'}<input className="field" type={register ? 'email' : 'text'} inputMode={register ? 'email' : 'text'} autoComplete="username" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></label>{register && <label className="mt-4 block">Phone number (optional)<input className="field" type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Add this to sign in with your phone" /></label>}<label className="mt-4 block">Password<input className="field" type="password" minLength={register ? 12 : undefined} autoComplete={register ? 'new-password' : 'current-password'} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required /></label>{!register && <p className="mt-2 text-sm text-charcoal/70">Use the email or phone number saved to your account, with your password.</p>}<button disabled={busy} className="mt-6 min-h-12 w-full rounded-full bg-gold font-medium">{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button><p className="mt-4 text-center text-sm">{register ? 'Already have an account?' : 'New to Sasthas?'} <Link className="underline" to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create one'}</Link></p></form></section>;
}
