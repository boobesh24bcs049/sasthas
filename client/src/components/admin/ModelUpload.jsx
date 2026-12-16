import { useState } from 'react';
import { admin } from '../../services/admin';

export function ModelUpload({ url, onChange, onBusy }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function upload(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!/\.glb$/i.test(file.name) || file.size > 10 * 1024 * 1024) {
      setError('Choose a GLB file of 10 MB or less.');
      return;
    }
    setError('');
    setBusy(true);
    onBusy(true);
    try {
      const { data } = await admin.upload(file);
      if (data.resourceType !== 'raw') throw new Error('Choose a binary GLB model.');
      onChange(data.url);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
      onBusy(false);
    }
  }

  return <section className="mt-5 rounded-3xl border border-charcoal/10 bg-white p-5" aria-busy={busy}>
    <h2 className="font-serif text-2xl">3D model <span className="font-sans text-sm">(optional)</span></h2>
    <p className="mt-2 text-charcoal/80">Upload a GLB file up to 10 MB. Aim for under 2 MB for phones.</p>
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <label className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-charcoal/20 px-4 focus-within:ring-2 focus-within:ring-gold">
        {busy ? 'Uploading…' : url ? 'Replace model' : 'Choose model'}
        <input type="file" className="sr-only" accept=".glb,model/gltf-binary" disabled={busy} onChange={upload} />
      </label>
      {url && <button type="button" className="rounded-full border border-maroon px-4 text-maroon" disabled={busy}
        onClick={() => { onChange(null); setError(''); }}>Remove model</button>}
    </div>
    {url && <p className="mt-3" role="status">Model attached</p>}
    {error && <p role="alert" className="mt-3 rounded-xl bg-maroon p-3 text-white">{error}</p>}
  </section>;
}
