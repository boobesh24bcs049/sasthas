import { imageUrl } from '../../config/constants';
import { useEffect, useState } from 'react';
import { PageState } from '../../components/common/PageState';
import { ConfirmDialog } from '../../components/admin/ConfirmDialog';
import { admin } from '../../services/admin';

const blank = { name: '', slug: '', description: '', banner: null, parent: '', templateLabel: '', sizes: [], displayOrder: 0, isActive: true };
const toSlug = (value) => value.toLowerCase().trim().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function fromCategory(category) {
  return { name: category.name || '', slug: category.slug || '', description: category.description || '', banner: category.banner || null,
    parent: typeof category.parent === 'object' ? category.parent?.id || '' : category.parent || '',
    templateLabel: category.defaultSizeTemplate?.label || '', sizes: category.defaultSizeTemplate?.sizes || [],
    displayOrder: category.displayOrder || 0, isActive: category.isActive !== false };
}

export function Categories() {
  const [state, setState] = useState({ loading: true });
  const [form, setForm] = useState(blank); const [sizeDraft, setSizeDraft] = useState('');
  const [editingId, setEditingId] = useState(''); const [error, setError] = useState('');
  const [pending, setPending] = useState(null); const [saving, setSaving] = useState(false); const [uploadingBanner, setUploadingBanner] = useState(false);
  const load = () => { setState({ loading: true }); admin.categories().then((result) => setState({ data: result.data })).catch((reason) => setState({ error: reason.message })); };
  useEffect(load, []);
  const change = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const reset = () => { setForm(blank); setSizeDraft(''); setEditingId(''); setError(''); };
  const edit = (category) => { setForm(fromCategory(category)); setSizeDraft(''); setEditingId(category.id); setError(''); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const addSize = (value) => {
    const additions = value.split(',').map((size) => size.trim()).filter(Boolean);
    if (!additions.length) return setSizeDraft('');
    const merged = [...form.sizes, ...additions].map((size) => size.trim()).filter(Boolean);
    const unique = [...new Map(merged.map((size) => [size.toLowerCase(), size])).values()].slice(0, 20);
    change('sizes', unique); setSizeDraft('');
  };
  const uploadBanner = async (file) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setError('Banner image must be under 5 MB.'); return; }
    setUploadingBanner(true);
    try { const result = await admin.upload(file); change('banner', { url: result.data.url, publicId: result.data.publicId, alt: `${form.name || 'Collection'} banner` }); }
    catch (reason) { setError(reason.message); }
    finally { setUploadingBanner(false); }
  };
  const save = async (event) => {
    event.preventDefault(); setSaving(true); setError('');
    const sizes = [...new Map(form.sizes.map((size) => [size.trim().toLowerCase(), size.trim()]).filter(([key]) => key)).values()].slice(0, 20);
    const body = { name: form.name.trim(), ...(form.slug.trim() ? { slug: form.slug.trim() } : {}), description: form.description.trim(), banner: form.banner, parent: form.parent || null,
      defaultSizeTemplate: form.templateLabel.trim() || sizes.length ? { label: form.templateLabel.trim(), sizes } : null,
      displayOrder: Number(form.displayOrder), isActive: form.isActive };
    try { if (editingId) await admin.updateCategory(editingId, body); else await admin.createCategory(body); reset(); load(); }
    catch (reason) { setError(reason.message); }
    finally { setSaving(false); }
  };
  const remove = async () => { try { await admin.deleteCategory(pending.id); setPending(null); setError(''); load(); } catch (reason) { setPending((item) => ({ ...item, error: reason.message })); } };
  if (state.loading) return <PageState />;
  if (state.error) return <PageState type="error" message={state.error} retry={load} />;
  const descendants = (id) => { const out = new Set(); const walk = (parentId) => state.data.filter((category) => (category.parent?.id || category.parent) === parentId).forEach((child) => { if (!out.has(child.id)) { out.add(child.id); walk(child.id); } }); walk(id); return out; };
  const blocked = editingId ? descendants(editingId) : new Set();
  const parentOptions = state.data.filter((category) => category.id !== editingId && !blocked.has(category.id));
  const savedSlug = state.data.find((category) => category.id === editingId)?.slug;
  const previewSlug = form.slug.trim() ? toSlug(form.slug) : toSlug(form.name);
  return <>
    <h1 className="font-serif text-4xl">Collections</h1>
    <form onSubmit={save} className="mt-5 grid gap-4 rounded-3xl border border-charcoal/10 bg-white p-5 sm:grid-cols-2">
      <label className="text-sm font-medium">Name<input className="field" required minLength="2" value={form.name} onChange={(event) => change('name', event.target.value)} placeholder="e.g. Festive Edit" /></label>
      <label className="flex min-h-11 items-center gap-2 text-sm font-medium"><input type="checkbox" checked={form.isActive} onChange={(event) => change('isActive', event.target.checked)} />Visible in storefront</label>
      <label className="text-sm font-medium sm:col-span-2">Description<textarea className="field min-h-20" maxLength="500" value={form.description} onChange={(event) => change('description', event.target.value)} placeholder="A short introduction shown on the collection page" /><span className="text-sm text-charcoal/75">{form.description.length} / 500</span></label>
      <details open={Boolean(editingId)} className="sm:col-span-2 rounded-2xl border border-charcoal/10 p-4"><summary className="min-h-11 cursor-pointer py-2 font-medium">More options</summary>
        <div className="grid gap-4 pt-3 sm:grid-cols-2">
          <label className="text-sm font-medium">Slug<input className="field" value={form.slug} onChange={(event) => change('slug', event.target.value)} placeholder="festive-edit" /><span className="block text-sm text-charcoal/75">Preview: yoursite.com/collections/{previewSlug || 'collection-name'}</span>{editingId && savedSlug !== form.slug && <span className="block text-sm text-maroon">Changing this breaks existing links.</span>}</label>
          <label className="text-sm font-medium">Parent collection<select className="field" value={form.parent} onChange={(event) => change('parent', event.target.value)}><option value="">Top-level collection</option>{parentOptions.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          <div><p className="text-sm font-medium">Banner image (optional)</p><p className="mt-1 text-sm text-charcoal/75">Recommended 1600×600px, JPG, PNG or WebP, under 5 MB.</p><div className="mt-2 flex flex-wrap items-center gap-3"><label className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-charcoal/20 px-4">{uploadingBanner ? 'Uploading…' : 'Upload banner'}<input disabled={uploadingBanner} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { uploadBanner(event.target.files?.[0]); event.target.value = ''; }} /></label>{form.banner?.url && <><img className="h-16 w-28 rounded-xl object-cover" src={imageUrl(form.banner.url)} alt={form.banner.alt || ''} /><button type="button" onClick={() => change('banner', null)} className="min-h-11 px-3 text-sm underline">Remove banner</button></>}</div></div>
          <label className="text-sm font-medium">Display order<input className="field" type="number" min="0" max="9999" step="1" value={form.displayOrder} onChange={(event) => change('displayOrder', event.target.value)} /><span className="text-sm text-charcoal/75">Lower numbers appear first.</span></label>
          <label className="text-sm font-medium">Template name (optional)<input className="field" value={form.templateLabel} onChange={(event) => change('templateLabel', event.target.value)} placeholder="Blouse sizes" /></label>
          <div className="text-sm font-medium">Sizes pre-filled on new products<div className="field flex min-h-12 flex-wrap items-center gap-2"><div className="flex flex-wrap gap-2">{form.sizes.map((size) => <span key={size} className="inline-flex items-center gap-1 rounded-full bg-mint px-3 py-1 text-charcoal">{size}<button type="button" aria-label={`Remove size ${size}`} onClick={() => change('sizes', form.sizes.filter((item) => item !== size))}>×</button></span>)}</div><input className="min-w-20 flex-1 border-0 p-1 outline-none" value={sizeDraft} onChange={(event) => { if (event.target.value.includes(',')) addSize(event.target.value); else setSizeDraft(event.target.value); }} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); addSize(sizeDraft); } }} onBlur={() => addSize(sizeDraft)} placeholder="Type a size, press Enter" /></div><span className="text-sm text-charcoal/75">Up to 20 unique sizes.</span></div>
        </div>
      </details>
      {error && <p role="alert" className="sm:col-span-2 text-sm text-maroon">{error}</p>}
      <div className="sticky bottom-0 z-10 -mx-5 -mb-5 flex flex-wrap gap-3 border-t border-charcoal/10 bg-white/95 p-4 backdrop-blur sm:col-span-2 sm:static sm:mx-0 sm:mb-0 sm:border-0 sm:bg-transparent sm:p-0"><button disabled={saving || uploadingBanner} className="min-h-11 rounded-full bg-gold px-5 font-medium">{saving ? 'Saving…' : editingId ? 'Save collection' : 'Save collection'}</button>{editingId && <button type="button" onClick={reset} className="min-h-11 rounded-full border border-charcoal/20 px-5">Cancel edit</button>}</div>
    </form>
    <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{state.data.map((item) => <article key={item.id} className="overflow-hidden rounded-3xl border border-charcoal/10 bg-white">{item.banner?.url && <img className="h-36 w-full object-cover" src={imageUrl(item.banner.url)} alt={item.banner.alt || ''} />}<div className="p-5"><div className="flex items-start justify-between gap-3"><div><h2 className="font-serif text-2xl">{item.name}</h2><p className="mt-1 text-sm text-charcoal/70">/{item.slug} · Order {item.displayOrder}</p>{item.parent?.name && <p className="mt-1 text-sm">Under {item.parent.name}</p>}</div><span className={item.isActive ? 'rounded-full bg-mint px-3 py-1 text-xs font-medium' : 'rounded-full bg-cream px-3 py-1 text-xs'}>{item.isActive ? 'Visible' : 'Hidden'}</span></div>{item.description && <p className="mt-3 line-clamp-2 text-sm">{item.description}</p>}{item.defaultSizeTemplate?.sizes?.length > 0 && <p className="mt-3 text-sm">{item.defaultSizeTemplate.label || 'Default sizes'}: {item.defaultSizeTemplate.sizes.join(', ')}</p>}<div className="mt-4 flex gap-2"><button onClick={() => edit(item)} className="min-h-11 rounded-full border border-charcoal/20 px-4 text-sm">Edit</button><button onClick={() => setPending({ id: item.id, name: item.name })} className="min-h-11 rounded-full border border-maroon px-4 text-sm text-maroon">Delete</button></div></div></article>)}</div>
    {pending && <ConfirmDialog title={`Delete ${pending.name}?`} description="Deletion is blocked while products or subcollections use this collection. Reassign them, or edit this collection to hide it." error={pending.error} onCancel={() => setPending(null)} onConfirm={remove} />}
  </>;
}
