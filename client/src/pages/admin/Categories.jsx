import { imageUrl } from '../../config/constants';
import { useEffect, useState } from 'react';
import { PageState } from '../../components/common/PageState';
import { hiddenCollections } from '../../components/admin/collectionVisibility';
import { ConfirmDialog } from '../../components/admin/ConfirmDialog';
import { admin } from '../../services/admin';

const blank = { name: '', slug: '', description: '', banner: null, isActive: true };
const toSlug = (value) => value.toLowerCase().trim().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function fromCategory(category) {
  return { name: category.name || '', slug: category.slug || '', description: category.description || '', banner: category.banner || null,
    isActive: category.isActive !== false };
}

export function Categories() {
  const [state, setState] = useState({ loading: true });
  const [form, setForm] = useState(blank);
  const [editingId, setEditingId] = useState(''); const [error, setError] = useState('');
  const [pending, setPending] = useState(null); const [saving, setSaving] = useState(false); const [uploadingBanner, setUploadingBanner] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [draggingBanner, setDraggingBanner] = useState(false);
  const busy = saving || uploadingBanner || deleting;
  const load = () => { setState({ loading: true }); admin.categories().then((result) => setState({ data: result.data })).catch((reason) => setState({ error: reason.message })); };
  useEffect(load, []);
  const change = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const reset = () => { setForm(blank); setEditingId(''); setError(''); };
  const edit = (category) => { setForm(fromCategory(category)); setEditingId(category.id); setError(''); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const uploadBanner = async (file) => {
    if (!file || busy) return;
    setError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setError('Choose a JPEG, PNG or WebP banner.'); return; }
    if (file.size > 5 * 1024 * 1024) { setError('Banner image must be under 5 MB.'); return; }
    setUploadingBanner(true);
    try { const result = await admin.upload(file); change('banner', { url: result.data.url, publicId: result.data.publicId, alt: `${form.name || 'Collection'} banner` }); }
    catch (reason) { setError(reason.message); }
    finally { setUploadingBanner(false); }
  };
  const dropBanner = (event) => {
    event.preventDefault();
    setDraggingBanner(false);
    if (busy) return;
    const { files } = event.dataTransfer;
    if (files.length > 1) return setError('Choose one banner image.');
    uploadBanner(files[0]);
  };
  const save = async (event) => {
    event.preventDefault();
    if (busy) return;
    setError('');
    if (!form.slug && !toSlug(form.name)) return setError('Use at least one English letter or digit in the collection name.');
    setSaving(true);
    const body = {
      name: form.name.trim(),
      ...(form.slug && { slug: form.slug }),
      description: form.description.trim(),
      banner: form.banner,
      isActive: form.isActive,
    };
    try { if (editingId) await admin.updateCategory(editingId, body); else await admin.createCategory(body); reset(); load(); }
    catch (reason) { setError(reason.message); }
    finally { setSaving(false); }
  };
  const remove = async () => {
    if (!pending || busy) return;
    setDeleting(true);
    try {
      await admin.deleteCategory(pending.id);
      if (editingId === pending.id) reset();
      setPending(null);
      load();
    } catch (reason) { setPending((item) => ({ ...item, error: reason.message })); }
    finally { setDeleting(false); }
  };
  if (state.loading) return <PageState />;
  if (state.error) return <PageState type="error" message={state.error} retry={load} />;
  const hidden = hiddenCollections(state.data);
  return <>
    <h1 className="font-serif text-4xl">Collections</h1>
    <form onSubmit={save}>
      <fieldset disabled={busy} className="mt-5 grid min-w-0 gap-4 rounded-3xl border border-charcoal/10 bg-white p-5 sm:grid-cols-2">
      <label className="text-sm font-medium">Name<input className="field" required minLength="2" maxLength="100" value={form.name} onChange={(event) => change('name', event.target.value)} placeholder="e.g. Festive Edit" /></label>
      <label className="flex min-h-11 items-center gap-2 text-sm font-medium"><input type="checkbox" checked={form.isActive} onChange={(event) => change('isActive', event.target.checked)} />Visible in storefront</label>
      <label className="text-sm font-medium sm:col-span-2">Description<textarea className="field min-h-20" maxLength="500" value={form.description} onChange={(event) => change('description', event.target.value)} placeholder="A short introduction shown on the collection page" /><span className="text-sm text-charcoal/75">{form.description.length} / 500</span></label>
      <div className="sm:col-span-2">
        <p className="mb-2 text-sm font-medium">Banner image (optional)</p>
        <label onDragOver={(event) => {
          event.preventDefault();
          event.dataTransfer.dropEffect = busy ? 'none' : 'copy';
          if (!busy) setDraggingBanner(true);
        }} onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setDraggingBanner(false);
        }} onDrop={dropBanner}
          className={`block rounded-2xl border-2 border-dashed px-4 py-5 text-center focus-within:ring-2 focus-within:ring-gold ${draggingBanner ? 'border-gold bg-gold/10' : 'border-charcoal/25'} ${busy ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-mint/30'}`}>
          <span aria-live="polite" className="block font-medium">
            {uploadingBanner ? 'Uploading…' : form.banner?.url ? 'Upload a replacement or drag it here' : 'Upload an image or drag it here'}
          </span>
          <span className="mt-1 block text-sm text-charcoal/75">JPG, PNG or WebP · Up to 5 MB</span>
          <input aria-label="Upload banner image" className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
            uploadBanner(event.target.files?.[0]);
            event.target.value = '';
          }} />
        </label>
        {form.banner?.url && <div className="mt-3 flex flex-wrap items-center gap-3">
          <img className="h-16 w-28 rounded-xl object-cover" src={imageUrl(form.banner.url)} alt={form.banner.alt || ''} />
          <button type="button" onClick={() => change('banner', null)} className="min-h-11 px-3 text-sm underline">Remove banner</button>
        </div>}
      </div>
      {error && <p role="alert" className="sm:col-span-2 text-sm text-maroon">{error}</p>}
      <div className="sticky bottom-0 z-10 -mx-5 -mb-5 flex flex-wrap gap-3 border-t border-charcoal/10 bg-white/95 p-4 backdrop-blur sm:col-span-2 sm:static sm:mx-0 sm:mb-0 sm:border-0 sm:bg-transparent sm:p-0"><button disabled={busy} className="min-h-11 rounded-full bg-gold px-5 font-medium">{saving ? 'Saving…' : 'Save collection'}</button>{editingId && <button type="button" onClick={reset} className="min-h-11 rounded-full border border-charcoal/20 px-5">Cancel edit</button>}</div>
      </fieldset>
    </form>
    {!state.data.length && <p className="mt-5 rounded-2xl border border-charcoal/10 bg-white p-5">No collections yet.</p>}
    <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {state.data.map((item) => <article key={item.id} className="flex min-w-0 flex-col overflow-hidden rounded-3xl border border-charcoal/10 bg-white">
        {item.banner?.url && <img className="h-36 w-full object-cover" src={imageUrl(item.banner.url)} alt={item.banner.alt || ''} />}
        <div className="flex flex-1 flex-col p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-serif text-2xl">{item.name}</h2>
              <p className="mt-1 text-sm text-charcoal/70">/{item.slug} · Order {item.displayOrder}</p>
              {item.parentName && <p className="mt-1 text-sm">Under {item.parentName}</p>}
            </div>
            <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${hidden.has(item.id) ? 'bg-cream' : 'bg-mint'}`}>
              {hidden.has(item.id) ? 'Hidden' : 'Visible'}
            </span>
          </div>
          {item.isActive && hidden.has(item.id) && <p className="mt-2 text-sm text-maroon">Hidden by a parent collection</p>}
          {item.description && <p className="mt-3 line-clamp-2 text-sm">{item.description}</p>}
          {item.defaultSizeTemplate?.sizes?.length > 0 && <p className="mt-3 text-sm">{item.defaultSizeTemplate.label || 'Default sizes'}: {item.defaultSizeTemplate.sizes.join(', ')}</p>}
          <div className="mt-auto flex flex-wrap gap-2 pt-4">
            <button disabled={busy} onClick={() => edit(item)} className="min-h-11 rounded-full border border-charcoal/20 px-4 text-sm">Edit</button>
            <button disabled={busy} onClick={() => setPending({ id: item.id, name: item.name })} className="min-h-11 rounded-full border border-maroon px-4 text-sm text-maroon">Delete</button>
          </div>
        </div>
      </article>)}
    </div>
    {pending && <ConfirmDialog title={`Delete ${pending.name}?`} description="Deletion is blocked while products or subcollections use this collection. Reassign them, or edit this collection to hide it." error={pending.error} busy={deleting} confirmLabel="Delete collection" onCancel={() => setPending(null)} onConfirm={remove} />}
  </>;
}
