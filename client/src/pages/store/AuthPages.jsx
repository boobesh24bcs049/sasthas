import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { announceSessionChange, useAuth } from '../../store/auth';
import { useCart } from '../../store/cart';
import { PageState } from '../../components/common/PageState';
import { BRAND_NAME } from '../../config/constants';

export function AuthPage({ register = false }) {
  const [form, setForm] = useState({ name: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);
  const codeInput = useRef(null);
  const inFlight = useRef(false);
  const { user, ready, expired, login, requestSignupCode, register: createAccount } = useAuth();
  const mergeBag = useCart((state) => state.mergeAndLoad);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setError('');
    setVisible(false);
    setChallenge(null);
    setCode('');
    setForm((current) => ({ ...current, phone: '', password: '' }));
  }, [register]);

  useEffect(() => {
    if (!challenge) return;
    codeInput.current?.focus();
    const updateCountdown = () => setResendSeconds(Math.max(0, Math.ceil((challenge.resendAt - Date.now()) / 1000)));
    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timer);
  }, [challenge]);

  if (!ready) return <PageState label="Checking your account…" />;
  if (user && !busy) return <Navigate to={user.role === 'admin' ? '/admin' : '/'} replace />;

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const sendCode = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      const next = await requestSignupCode(form.phone);
      setResendSeconds(next.resendAfterSeconds);
      setChallenge({ ...next, resendAt: Date.now() + next.resendAfterSeconds * 1000 });
      setCode('');
    } catch (reason) {
      setError(reason.message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  const submit = async (event) => {
    event.preventDefault();
    if (register && !challenge) return sendCode();
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      const account = register
        ? await createAccount({ ...form, challengeId: challenge.challengeId, code })
        : await login(form.phone.trim(), form.password);
      if (account.role === 'admin') {
        navigate('/admin', { replace: true });
        return;
      }
      const requested = location.state?.from;
      const registrationDestination = typeof requested === 'string' && /^\/(?![\\/])/.test(requested) ? requested : '/shop';
      const destination = register ? registrationDestination : '/';
      const state = { couponCode: location.state?.couponCode };
      try {
        await mergeBag();
      } catch {
        // The bag will retry the merge when the account refreshes.
      } finally {
        announceSessionChange();
      }
      navigate(destination, { replace: true, state });
    } catch (reason) {
      setError(reason.message);
      inFlight.current = false;
      setBusy(false);
    }
  };

  return <section className="mx-auto max-w-[31rem] px-5 py-10 sm:px-6 sm:py-14">
    <form onSubmit={submit} className="rounded-2xl border border-charcoal/10 bg-white px-5 py-6 sm:px-8 sm:py-8" aria-busy={busy}>
      <h1 className="font-serif text-4xl tracking-tight">{challenge ? 'Verify your phone' : register ? 'Create your account' : 'Sign in'}</h1>
      {challenge && <p className="mt-2 text-charcoal/75 [overflow-wrap:anywhere]">Enter the six-digit code for {form.phone.trim()}.</p>}
      {!register && expired && <p role="status" className="mt-4 rounded-xl bg-sky p-3">Your session expired. Please sign in again.</p>}
      {!register && location.state?.passwordChanged && <p role="status" className="mt-4 rounded-xl bg-mint p-3">Password changed. Please sign in again.</p>}
      {error && <p role="alert" className="mt-4 rounded-lg bg-maroon/10 p-3 text-sm text-maroon">{error}</p>}
      {challenge ? <fieldset disabled={busy} className="mt-6 min-w-0 space-y-4">
        {challenge.previewCode && <p role="status" className="rounded-xl bg-mint p-3">
          Local test code <strong data-testid="signup-preview-code">{challenge.previewCode}</strong>
        </p>}
        <label className="block text-sm font-medium">
          Verification code
          <input ref={codeInput} className="field tracking-widest" inputMode="numeric" autoComplete="one-time-code"
            pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))} required />
        </label>
        <div className="flex flex-wrap gap-x-4">
          <button type="button" onClick={sendCode} disabled={resendSeconds > 0} className="text-sm font-medium text-maroon underline disabled:opacity-60">
            {resendSeconds > 0 ? 'Resend in ' + resendSeconds + 's' : 'Resend code'}
          </button>
          <button type="button" onClick={() => { setChallenge(null); setError(''); setCode(''); }}
            className="text-sm font-medium text-maroon underline">Edit phone number</button>
        </div>
      </fieldset> : <fieldset disabled={busy} className="mt-6 min-w-0 space-y-4">
        {register && <label className="block text-sm font-medium">Name<input className="field" autoComplete="name" minLength={2} maxLength={100} value={form.name} onChange={update('name')} required /></label>}
        <label className="block text-sm font-medium">
          Phone number
          <input className="field" type="tel" autoComplete={register ? 'tel' : 'username'}
            minLength={register ? 10 : 7} maxLength={25} value={form.phone} onChange={update('phone')} required />
        </label>
        <div>
          <label htmlFor="customer-password" className="text-sm font-medium">Password</label>
          <div className="relative">
            <input id="customer-password" className="field pr-20" type={visible ? 'text' : 'password'} minLength={register ? 12 : undefined} maxLength={128} autoComplete={register ? 'new-password' : 'current-password'} value={form.password} onChange={update('password')} aria-describedby={register ? 'password-hint' : undefined} required />
            <button type="button" aria-controls="customer-password" aria-pressed={visible} onClick={() => setVisible((current) => !current)} className="absolute right-1 top-1/2 -translate-y-1/2 rounded-lg px-3 text-sm font-medium text-maroon">{visible ? 'Hide' : 'Show'}</button>
          </div>
          {register && <p id="password-hint" className="mt-1 text-sm text-charcoal">At least 12 characters</p>}
        </div>
      </fieldset>}
      <button type="submit" disabled={busy} className="mt-6 min-h-12 w-full rounded-full bg-gold px-5 font-medium hover:bg-gold/85 disabled:opacity-60">
        {busy ? 'Please wait…' : challenge ? 'Verify and create account' : register ? 'Send verification code' : 'Sign in'}
      </button>
      {!register && <Link to="/contact#account-help" className="mt-2 flex min-h-11 items-center justify-center text-sm font-medium text-maroon underline underline-offset-4">Forgot password?</Link>}
      <p className="mt-4 text-center text-sm">{register ? 'Already have an account?' : `New to ${BRAND_NAME}?`} <Link className="inline-flex min-h-11 items-center px-1 font-medium text-maroon underline underline-offset-4" state={location.state} to={register ? '/login' : '/register'} aria-disabled={busy} onClick={(event) => { if (busy) event.preventDefault(); }}>{register ? 'Sign in' : 'Create an account'}</Link></p>
    </form>
  </section>;
}
