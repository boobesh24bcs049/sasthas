import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { BRAND_NAME } from '../../config/constants';
import { useAuth } from '../../store/auth';

export function AdminLogin() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { login, user, ready, expired } = useAuth();
  const from = useLocation().state?.from;
  const destination = typeof from === 'string' && /^\/admin\/(?:products|categories|coupons|orders|customers)(?:[/?#]|$)/.test(from)
    && !from.includes('..') && !from.includes('\\') ? from : '/admin';

  if (!ready) return <main className="grid min-h-[100dvh] place-items-center bg-cream"><p role="status">Checking admin session…</p></main>;
  if (user?.role === 'admin') return <Navigate to={destination} replace />;

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await login(identifier.trim(), password, { adminOnly: true });
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  };

  const customer = user?.role === 'user';
  return <main className="grid min-h-[100dvh] place-items-center bg-cream p-5">
    <form onSubmit={submit} aria-busy={busy}
      className="w-full max-w-md rounded-[2rem] border border-gold/50 bg-white p-6 shadow-sm sm:p-7">
      <div className="mb-7 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-charcoal font-serif text-xl text-gold">S</span>
        <h1 className="mt-3 font-serif text-3xl">{BRAND_NAME} Admin</h1>
        <p className="mt-1 text-charcoal/70">Manage the boutique with care.</p>
      </div>
      {expired && <p role="status" className="mb-4 rounded-xl bg-sky p-3">Your session expired. Please sign in again.</p>}
      {error && <p role="alert" className="mb-4 rounded-xl bg-maroon/10 p-3 text-sm text-maroon">{error}</p>}
      <fieldset disabled={busy} className="min-w-0 space-y-4">
        <label className="block text-sm font-medium">Phone number or email
          <input autoComplete="username" autoCapitalize="none" spellCheck={false} className="field" maxLength={254}
            value={identifier} onChange={(event) => setIdentifier(event.target.value)} required />
        </label>
        <label className="block text-sm font-medium">Password
          <input autoComplete="current-password" className="field" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        </label>
      </fieldset>
      <button disabled={busy} className="mt-6 min-h-11 w-full rounded-full bg-gold font-medium disabled:opacity-60">
        {busy ? 'Signing in…' : 'Sign in'}
      </button>
      <Link to={customer ? '/shop' : '/login'} replace aria-disabled={busy}
        onClick={(event) => { if (busy) event.preventDefault(); }}
        className="mt-3 flex min-h-11 w-full items-center justify-center rounded-full border border-charcoal/20 bg-mint/40 px-3 text-center font-medium hover:bg-mint/70 aria-disabled:opacity-60">
        {customer ? 'Return to shop' : 'Switch to customer login'}
      </Link>
    </form>
  </main>;
}
