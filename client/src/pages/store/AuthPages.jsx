import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { announceSessionChange, useAuth } from '../../store/auth';
import { useCart } from '../../store/cart';
import { PageState } from '../../components/common/PageState';
import { BRAND_NAME } from '../../config/constants';

export function AuthPage({ register = false }) {
  const [form, setForm] = useState({ name: '', identifier: '', password: '' });
  const [legacyEmail, setLegacyEmail] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);
  const inFlight = useRef(false);
  const { user, ready, expired, login, register: createAccount } = useAuth();
  const mergeBag = useCart((state) => state.mergeAndLoad);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setError('');
    setVisible(false);
    setLegacyEmail(false);
    setForm((current) => ({ ...current, identifier: '', password: '' }));
  }, [register]);

  if (!ready) return <PageState label="Checking your account…" />;
  if (user?.role === 'user' && !busy) return <Navigate to="/profile" replace />;

  const useEmail = !register && legacyEmail;
  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      const identifier = form.identifier.trim();
      const account = register
        ? await createAccount({ name: form.name, phone: identifier, password: form.password })
        : await login(identifier, form.password);
      if (account.role === 'admin') {
        navigate('/admin', { replace: true });
        return;
      }
      const requested = location.state?.from;
      const destination = typeof requested === 'string' && /^\/(?![\\/])/.test(requested) ? requested : '/shop';
      try {
        await mergeBag();
        navigate(destination, { replace: true, state: { couponCode: location.state?.couponCode } });
      } catch {
        navigate('/cart', { replace: true });
      } finally {
        announceSessionChange();
      }
    } catch (reason) {
      setError(reason.message);
      inFlight.current = false;
      setBusy(false);
    }
  };

  return <section className="mx-auto max-w-[31rem] px-5 py-10 sm:px-6 sm:py-14">
    <form onSubmit={submit} className="rounded-2xl border border-charcoal/10 bg-white px-5 py-6 sm:px-8 sm:py-8" aria-busy={busy}>
      <h1 className="font-serif text-4xl tracking-tight">{register ? 'Create your account' : 'Sign in'}</h1>
      <p className="mt-2 text-charcoal/75">{user?.role === 'admin'
        ? 'You’re signed in as an admin. Use a customer account to shop.'
        : register ? 'Save your favourite pieces and track your orders.' : 'Access your saved pieces and orders.'}</p>
      {!register && expired && <p role="status" className="mt-4 rounded-xl bg-sky p-3">Your session expired. Please sign in again.</p>}
      {!register && location.state?.passwordChanged && <p role="status" className="mt-4 rounded-xl bg-mint p-3">Password changed. Please sign in again.</p>}
      {error && <p role="alert" className="mt-4 rounded-lg bg-maroon/10 p-3 text-sm text-maroon">{error}</p>}
      <fieldset disabled={busy} className="mt-6 min-w-0 space-y-4">
        {register && <label className="block text-sm font-medium">Name<input className="field" autoComplete="name" minLength={2} maxLength={100} value={form.name} onChange={update('name')} required /></label>}
        <label className="block text-sm font-medium">
          {useEmail ? 'Email' : 'Phone number'}
          <input className="field" type={useEmail ? 'email' : 'tel'} autoComplete={register ? 'tel' : 'username'}
            autoCapitalize="none" spellCheck={false} minLength={useEmail ? undefined : 7} maxLength={useEmail ? 254 : 25}
            value={form.identifier} onChange={update('identifier')} required />
        </label>
        <div>
          <label htmlFor="customer-password" className="text-sm font-medium">Password</label>
          <div className="relative">
            <input id="customer-password" className="field pr-20" type={visible ? 'text' : 'password'} minLength={register ? 12 : undefined} maxLength={128} autoComplete={register ? 'new-password' : 'current-password'} value={form.password} onChange={update('password')} aria-describedby={register ? 'password-hint' : undefined} required />
            <button type="button" aria-controls="customer-password" aria-pressed={visible} onClick={() => setVisible((current) => !current)} className="absolute right-1 top-1/2 -translate-y-1/2 rounded-lg px-3 text-sm font-medium text-maroon">{visible ? 'Hide' : 'Show'}</button>
          </div>
          {register && <p id="password-hint" className="mt-1 text-sm text-charcoal/70">Use at least 12 characters, up to 72 UTF-8 bytes.</p>}
        </div>
      </fieldset>
      <button type="submit" disabled={busy} className="mt-6 min-h-12 w-full rounded-full bg-gold px-5 font-medium hover:bg-gold/85 disabled:opacity-60">{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button>
      <p className="mt-4 text-center text-sm">{register ? 'Already have an account?' : `New to ${BRAND_NAME}?`} <Link className="inline-flex min-h-11 items-center px-1 font-medium text-maroon underline underline-offset-4" state={location.state} to={register ? '/login' : '/register'} aria-disabled={busy} onClick={(event) => { if (busy) event.preventDefault(); }}>{register ? 'Sign in' : 'Create an account'}</Link></p>
      {!register && <button type="button" disabled={busy} className="block w-full px-2 text-sm font-medium text-maroon underline underline-offset-4" onClick={() => {
        setLegacyEmail(!legacyEmail);
        setError('');
        setForm((current) => ({ ...current, identifier: '', password: '' }));
      }}>{useEmail ? 'Use a phone number' : 'Use an existing email account'}</button>}
      {!register && <Link to={user?.role === 'admin' ? '/admin' : '/admin/login'} replace aria-disabled={busy}
        onClick={(event) => { if (busy) event.preventDefault(); }}
        className="mt-2 flex min-h-11 items-center justify-center rounded-full border border-charcoal/20 bg-mint/40 px-3 font-medium hover:bg-mint/70 aria-disabled:opacity-60">
        {user?.role === 'admin' ? 'Return to admin' : 'Switch to admin login'}
      </Link>}
    </form>
  </section>;
}
