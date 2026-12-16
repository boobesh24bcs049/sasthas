import { useState } from 'react';
import { storeApi } from '../../services/store';
import { announceSessionChange, useAuth } from '../../store/auth';

export function PasswordForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function change(event) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const newPassword = form.get('newPassword');
    if (newPassword !== form.get('confirmation')) return setError('The new passwords do not match.');
    setBusy(true);
    setError('');
    try {
      await storeApi.changePassword({ currentPassword: form.get('currentPassword'), newPassword });
      useAuth.setState({ user: null, ready: true, passwordChanged: true, expired: false });
      announceSessionChange();
    } catch (reason) {
      setError(reason.message);
      setBusy(false);
    }
  }

  return <details className="rounded-2xl border border-charcoal/10 bg-white px-5 py-3">
    <summary className="min-h-11 cursor-pointer py-2 font-medium">Change password</summary>
    <form onSubmit={change} className="pb-3">
      <p className="mb-4">Use at least 12 characters. Changing your password signs you out on all devices.</p>
      <fieldset disabled={busy} className="grid min-w-0 gap-4">
        <label>Current password<input className="field" name="currentPassword" type="password" autoComplete="current-password" required /></label>
        <label>New password<input className="field" name="newPassword" type="password" autoComplete="new-password" minLength={12} required /></label>
        <label>Confirm new password<input className="field" name="confirmation" type="password" autoComplete="new-password" minLength={12} required /></label>
        {error && <p role="alert" className="rounded-xl bg-maroon p-3 text-white">{error}</p>}
        <button className="justify-self-start rounded-full bg-gold px-5 font-medium">{busy ? 'Updating…' : 'Update password'}</button>
      </fieldset>
    </form>
  </details>;
}
