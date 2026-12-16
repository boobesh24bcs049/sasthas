import { AdminDialog } from './AdminDialog';

export function ConfirmDialog({ title, description, confirmLabel = 'Confirm', onCancel, onConfirm, error, busy = false, confirmDisabled = false, children }) {
  return <AdminDialog title={title} busy={busy} onCancel={onCancel} alert>
    <p className="mt-2">{description}</p>
    {children}
    {error && <p role="alert" className="mt-2 text-maroon">{error}</p>}
    <div className="mt-5 flex flex-wrap justify-end gap-3">
      <button type="button" disabled={busy} onClick={onCancel} className="min-h-11 rounded-full border border-charcoal/20 px-5 disabled:opacity-50">Cancel</button>
      <button type="button" disabled={busy || confirmDisabled} onClick={onConfirm} className="min-h-11 rounded-full bg-maroon px-5 text-white disabled:opacity-50">{busy ? 'Working…' : confirmLabel}</button>
    </div>
  </AdminDialog>;
}
