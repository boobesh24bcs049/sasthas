import { useEffect, useRef, useState } from 'react';
import { storeApi } from '../../services/store';
import { ShopDialog } from './ShopDialog';

const actions = { password: 'Verify password', phone: 'Send verification code', code: 'Verify and update number' };

export function PhoneChangeForm({ onClose, onUpdated }) {
  const [password, setPassword] = useState('');
  const [authorization, setAuthorization] = useState('');
  const [phone, setPhone] = useState('');
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const field = useRef(null);
  const step = challenge ? 'code' : authorization ? 'phone' : 'password';

  useEffect(() => { field.current?.focus(); }, [step]);

  useEffect(() => {
    if (!challenge) return;
    const updateClock = () => setResendSeconds(Math.max(0, Math.ceil((challenge.resendAt - Date.now()) / 1000)));
    const timer = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(timer);
  }, [challenge]);

  async function run(task) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (reason) {
      if (authorization && reason.status === 403) {
        setAuthorization('');
        setChallenge(null);
        setCode('');
      }
      setError(reason.message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function sendCode() {
    const { data } = await storeApi.requestPhoneChangeCode({ authorization, phone: phone.trim() });
    setResendSeconds(data.resendAfterSeconds);
    setChallenge({ ...data, resendAt: Date.now() + data.resendAfterSeconds * 1000 });
    setCode('');
  }

  function submit(event) {
    event.preventDefault();
    return run(async () => {
      if (step === 'password') {
        const { data } = await storeApi.authorizePhoneChange({ currentPassword: password });
        setPassword('');
        setAuthorization(data.authorization);
      } else if (step === 'phone') {
        await sendCode();
      } else {
        const result = await storeApi.changePhone({ authorization, phone: phone.trim(), challengeId: challenge.challengeId, code });
        onUpdated(result);
      }
    });
  }

  return <ShopDialog title="Change phone number" onClose={() => { if (!inFlight.current) onClose(); }}>
    <form onSubmit={submit} aria-busy={busy}>
      {error && <p role="alert" className="mb-4 rounded-lg bg-maroon/10 p-3 text-maroon">{error}</p>}
      <fieldset disabled={busy} className="min-w-0 space-y-4">
        {step === 'password' && <label className="block text-sm font-medium">Current password
          <input ref={field} className="field" type="password" autoComplete="current-password" maxLength={128}
            value={password} onChange={(event) => setPassword(event.target.value)} required />
        </label>}
        {step === 'phone' && <label className="block text-sm font-medium">New phone number
          <input ref={field} className="field" type="tel" autoComplete="tel" minLength={10} maxLength={25}
            value={phone} onChange={(event) => setPhone(event.target.value)} required />
        </label>}
        {step === 'code' && <>
          <p className="break-words">Enter the six-digit code for {phone.trim()}.</p>
          {challenge.previewCode && <p role="status" className="rounded-xl bg-mint p-3">
            Local test code <strong data-testid="phone-change-preview-code">{challenge.previewCode}</strong>
          </p>}
          <label className="block text-sm font-medium">Verification code
            <input ref={field} className="field tracking-widest" inputMode="numeric" autoComplete="one-time-code"
              pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))} required />
          </label>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => run(sendCode)} disabled={resendSeconds > 0}
              className="min-h-11 text-sm font-medium text-maroon underline disabled:opacity-60">
              {resendSeconds > 0 ? `Resend in ${resendSeconds}s` : 'Resend code'}
            </button>
            <button type="button" onClick={() => { setChallenge(null); setCode(''); setError(''); }}
              className="min-h-11 text-sm font-medium text-maroon underline">Edit number</button>
          </div>
        </>}
        <button type="submit" className="min-h-11 rounded-full bg-gold px-5 font-semibold disabled:opacity-50">
          {busy ? 'Please wait…' : actions[step]}
        </button>
      </fieldset>
    </form>
  </ShopDialog>;
}
