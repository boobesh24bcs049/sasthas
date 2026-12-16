import { imageUrl } from '../../config/constants';
import { useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { PageState } from '../../components/common/PageState';
import { ModelUpload } from '../../components/admin/ModelUpload';
import { hiddenCollections } from '../../components/admin/collectionVisibility';
import { AdminField } from '../../components/admin/AdminField';
import { admin } from '../../services/admin';

const emptyVariant = { sku: '', size: '', color: '', stock: 0, isActive: true };
const initial = { name: '', description: '', price: '', salePrice: '', category: '', defaultColor: '', images: [], variants: [{ ...emptyVariant, groupId: 'color-group-default' }], isActive: true, isFeatured: false };
const imageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
async function shrinkImage(file, max = 2000) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
  const blob = await new Promise((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error('Could not prepare this image.')), 'image/webp', 0.85));
  const fileName = file.name.replace(/\.\w+$/, '.webp');
  return new File([blob], fileName, { type: 'image/webp' });
}

export function ProductForm() {
  const { id } = useParams();
  const [form, setForm] = useState(initial);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [modelBusy, setModelBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [removedColorGroups, setRemovedColorGroups] = useState(() => new Set());
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const navigate = useNavigate();
  const uploadInputId = useId();
  const alertRef = useRef(null);
  useEffect(() => {
    if (error) alertRef.current?.scrollIntoView({ block: 'center' });
  }, [error]);
  const imagesRef = useRef(form.images);
  const uploadCount = useRef(0);
  const saveInFlight = useRef(false);
  const loadRequest = useRef(0);
  const initialForm = useRef(null);
  const groupColorOriginals = useRef(new Map());
  imagesRef.current = form.images;

  const loadData = async () => {
    const request = ++loadRequest.current;
    setLoading(true); setLoadError('');
    try {
    const [categoryResult, productResult] = await Promise.all([admin.categories(), id ? admin.getProduct(id) : Promise.resolve(null)]);
    if (request !== loadRequest.current) return;
    setCategories(categoryResult.data);
    setRemovedColorGroups(new Set());
    if (id) {
      const product = productResult.data;
      const defaultColor = product.defaultColor || product.variants[0]?.color || '';
      const groupId = (color) => `saved-color:${color.trim().toLowerCase()}`;
      const loaded = {
        ...product, category: product.category?.id || product.category || '', defaultColor, salePrice: product.salePrice ?? '',
        images: product.images.map((image) => ({
          ...image, groupId: groupId(image.color || defaultColor), id: crypto.randomUUID(), previewUrl: image.url, status: 'done',
        })),
        variants: product.variants.map((variant) => ({ ...variant, groupId: groupId(variant.color) })),
      };
      setForm(loaded); initialForm.current = JSON.stringify(loaded);
    } else { setForm(initial); initialForm.current = JSON.stringify(initial); }
    } catch (reason) { if (request === loadRequest.current) setLoadError(reason.message); }
    finally { if (request === loadRequest.current) setLoading(false); }
  };
  useEffect(() => {
    loadData();
    return () => { loadRequest.current += 1; };
  }, [id]);

  const colors = [...new Map(form.variants.filter((variant) => variant.isActive !== false).map((variant) => variant.color.trim()).filter(Boolean).map((color) => [color.toLowerCase(), color])).values()];
  const variantGroups = [...form.variants.reduce((groups, variant, index) => {
    const groupKey = variant.groupId || `color:${variant.color.trim().toLowerCase()}`;
    if (!groups.has(groupKey)) groups.set(groupKey, { key: groupKey, color: variant.color, indices: [] });
    groups.get(groupKey).indices.push(index);
    return groups;
  }, new Map()).values()];
  const selectedDefault = colors.find((color) => color.toLowerCase() === form.defaultColor.toLowerCase()) || '';
  const isDirty = initialForm.current !== null && JSON.stringify(form) !== initialForm.current;
  const groupColors = new Map(variantGroups.map((group) => [group.key, group.color.trim()]));
  const preferredCoverColor = (selectedDefault || colors[0] || '').toLowerCase();
  const preferredCoverIndex = form.images.findIndex((image) => groupColors.get(image.groupId)?.toLowerCase() === preferredCoverColor);
  const coverIndex = preferredCoverIndex >= 0 ? preferredCoverIndex : 0;
  useEffect(() => {
    if (!isDirty) return undefined;
    const warnBeforeLeave = (event) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warnBeforeLeave);
    return () => window.removeEventListener('beforeunload', warnBeforeLeave);
  }, [isDirty]);

  useEffect(() => () => { imagesRef.current.forEach((image) => { if (image.file && image.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(image.previewUrl); }); }, []);

  const change = (name, value) => setForm((current) => ({ ...current, [name]: value }));
  const changeVariant = (index, name, value) => setForm((current) => ({ ...current, variants: current.variants.map((variant, position) => position === index ? { ...variant, [name]: value } : variant) }));
  const changeGroupColor = (indices, value) => setForm((current) => ({ ...current, variants: current.variants.map((variant, index) => indices.includes(index) ? { ...variant, color: value } : variant) }));
  const renameGroupColor = (group, value) => {
    const normalized = value.trim().replace(/\s+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
    const previousColor = groupColorOriginals.current.get(group.key) ?? group.color;
    groupColorOriginals.current.delete(group.key);
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, index) => group.indices.includes(index) ? { ...variant, color: normalized } : variant),
      defaultColor: current.defaultColor.toLowerCase() === previousColor.trim().toLowerCase() && previousColor.trim() ? normalized : current.defaultColor,
    }));
  };
  const removeColorGroup = (group) => {
    const members = form.variants.filter((_, index) => group.indices.includes(index));
    if (members.some((variant) => variant.id) && !window.confirm(`Remove ${group.color} from this product? Its existing variants will be deactivated.`)) return;
    form.images.filter((image) => image.groupId === group.key && image.file)
      .forEach((image) => URL.revokeObjectURL(image.previewUrl));
    setRemovedColorGroups((current) => new Set(current).add(group.key));
    setForm((current) => ({
      ...current,
      variants: current.variants.flatMap((variant, index) => group.indices.includes(index) ? (variant.id ? [{ ...variant, isActive: false }] : []) : [variant]),
      images: current.images.filter((image) => image.groupId !== group.key),
      defaultColor: current.defaultColor.toLowerCase() === group.color.trim().toLowerCase() ? '' : current.defaultColor,
    }));
  };
  const toggleVariantActive = (index, group, isActive) => {
    const colorKey = group.color.trim().toLowerCase();
    const lastActiveOfColor = !isActive && !form.variants.some((variant, position) => position !== index && variant.color.trim().toLowerCase() === colorKey && variant.isActive !== false);
    if (isActive) {
      setRemovedColorGroups((current) => new Set([...current].filter((key) => !variantGroups.some((item) => item.key === key && item.color.trim().toLowerCase() === colorKey))));
      changeVariant(index, 'isActive', true);
      return;
    }
    changeVariant(index, 'isActive', false);
    if (lastActiveOfColor && form.defaultColor.toLowerCase() === colorKey) change('defaultColor', '');
  };
  const removeSize = (index, group) => {
    if (group.indices.length === 1) return removeColorGroup(group);
    setForm((current) => ({ ...current, variants: current.variants.filter((_, position) => position !== index) }));
  };
  const addColorGroup = () => change('variants', [...form.variants, { ...emptyVariant, groupId: crypto.randomUUID() }]);
  const addSizeToGroup = (group) => change('variants', [...form.variants, { ...emptyVariant, color: group.color, groupId: group.key }]);
  const selectCategory = (categoryId) => {
    change('category', categoryId);
    if (id) return;
    const templateFor = (value) => categories.find((category) => category.id === value)?.defaultSizeTemplate?.sizes || [];
    const previousSizes = templateFor(form.category);
    const untouched = form.variants.length === (previousSizes.length || 1) && form.variants.every((variant, index) =>
      !variant.sku && variant.size === (previousSizes[index] || '') && !variant.color && !Number(variant.stock) && variant.isActive);
    if (untouched) {
      const sizes = templateFor(categoryId);
      change('variants', (sizes.length ? sizes : ['']).map((size) => ({ ...emptyVariant, size, groupId: 'color-group-default' })));
    }
  };
  const uploadImage = async (imageId) => {
    const image = form.images.find((item) => item.id === imageId);
    if (!image?.file || image.status === 'done' || image.status === 'uploading') return image;
    uploadCount.current += 1; setUploading(true); setError('');
    setForm((current) => ({ ...current, images: current.images.map((item) => item.id === imageId ? { ...item, status: 'uploading', uploadError: '' } : item) }));
    try {
      const optimized = await shrinkImage(image.file);
      if (optimized.size > 5 * 1024 * 1024) throw new Error('Image must be 5 MB or smaller after resizing.');
      const result = await admin.upload(optimized);
      const uploaded = { ...image, ...result.data, file: undefined, previewUrl: result.data.url, status: 'done', uploadError: '' };
      setForm((current) => ({ ...current, images: current.images.map((item) => item.id === imageId ? { ...uploaded, warning: item.warning } : item) }));
      URL.revokeObjectURL(image.previewUrl);
      return uploaded;
    } catch (reason) {
      setForm((current) => ({ ...current, images: current.images.map((item) => item.id === imageId ? { ...item, status: 'error', uploadError: reason.message } : item) }));
      throw reason;
    } finally { uploadCount.current -= 1; setUploading(uploadCount.current > 0); }
  };
  const addFiles = (files, group) => {
    if (!group.color.trim() || uploadCount.current || saveInFlight.current) return;
    const selected = Array.from(files || []);
    if (!selected.length) return;
    const remaining = Math.max(0, 8 - form.images.length);
    const accepted = [];
    const rejected = [];
    selected.slice(0, remaining).forEach((file) => {
      if (!imageTypes.has(file.type)) { rejected.push(`${file.name}: choose a JPG, PNG, or WebP image.`); return; }
      if (file.size > 25 * 1024 * 1024) { rejected.push(`${file.name}: files must be 25 MB or smaller.`); return; }
      const imageId = crypto.randomUUID();
      const previewUrl = URL.createObjectURL(file);
      const bitmap = new Image(); bitmap.onload = () => { const shortSide = Math.min(bitmap.naturalWidth, bitmap.naturalHeight); const ratio = bitmap.naturalWidth / bitmap.naturalHeight; const warning = shortSide < 800 ? 'Low resolution, under 800px' : (ratio < 0.68 || ratio > 0.82) ? 'Not 3:4, will be cropped' : ''; if (warning) updateImage(imageId, { warning }); }; bitmap.src = previewUrl;
      accepted.push({ id: imageId, file, previewUrl, status: 'local', alt: '', groupId: group.key });
    });
    if (selected.length > remaining) rejected.push('A product can have up to 8 images.');
    if (rejected.length) setError(rejected.join(' ')); else setError('');
    if (accepted.length) setForm((current) => ({ ...current, images: [...current.images, ...accepted] }));
  };
  const updateImage = (imageId, patch) => setForm((current) => ({ ...current, images: current.images.map((image) => image.id === imageId ? { ...image, ...patch } : image) }));
  const removeImage = (image) => { if (image.file && image.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(image.previewUrl); change('images', form.images.filter((item) => item.id !== image.id)); };
  const moveImage = (index, direction) => setForm((current) => {
    const groupId = current.images[index]?.groupId;
    const sameColor = current.images.map((image, position) => ({ image, position })).filter(({ image }) => image.groupId === groupId).map(({ position }) => position);
    const colorPosition = sameColor.indexOf(index);
    const target = sameColor[colorPosition + direction];
    if (target === undefined) return current;
    const images = [...current.images]; [images[index], images[target]] = [images[target], images[index]];
    return { ...current, images };
  });
  const makeCover = (index) => setForm((current) => {
    const selected = current.images[index];
    const color = groupColors.get(selected.groupId);
    return { ...current, defaultColor: color, images: [selected, ...current.images.filter((_, position) => position !== index)] };
  });
  const renderImageCard = (image, index, colorPosition, colorImageCount) => {
    const status = image.status === 'done' ? 'Uploaded' : image.status === 'uploading' ? 'Uploading…' : image.status === 'error' ? 'Upload failed, Retry' : 'Not uploaded yet';
    const badgeClass = image.status === 'done' ? 'bg-mint' : image.status === 'error' ? 'bg-maroon text-white' : 'bg-sky';
    return <article key={image.id || image.publicId || image.url} className="rounded-2xl bg-cream p-3">
      <div className="relative mx-auto aspect-[3/4] max-w-56 overflow-hidden rounded-t-[7rem] rounded-b-2xl border border-gold/50 bg-white"><img className="size-full object-cover" src={imageUrl(image.previewUrl || image.url)} alt={image.alt || form.name || 'Product image'} />{index === coverIndex && <span className="absolute bottom-2 left-2 rounded-full bg-gold px-3 py-1 text-xs font-medium text-charcoal">Cover</span>}</div>
      <div className="mt-3 flex items-center justify-between gap-2"><span className={`rounded-full px-3 py-1 text-xs ${badgeClass}`}>{status}</span><button type="button" onClick={() => removeImage(image)} className="min-h-11 rounded-full border border-maroon px-3 text-sm text-maroon">Remove</button></div>
      {image.uploadError && <p role="alert" className="mt-2 text-xs text-maroon">{image.uploadError}</p>}
      {image.warning && <p className="mt-2 text-xs text-walnut">⚠ {image.warning}</p>}
      {image.status === 'error' && <button type="button" onClick={() => uploadImage(image.id).catch(() => {})} className="mt-2 min-h-11 rounded-full border border-charcoal/20 px-3 text-sm">Retry upload</button>}
      {(colorImageCount > 1 || (index !== coverIndex && colors.includes(groupColors.get(image.groupId)))) && <div className="mt-2 flex flex-wrap gap-2">{colorImageCount > 1 && <><button type="button" disabled={colorPosition === 0} onClick={() => moveImage(index, -1)} className="min-h-11 rounded-full border px-3 text-sm disabled:opacity-40">Move up</button><button type="button" disabled={colorPosition === colorImageCount - 1} onClick={() => moveImage(index, 1)} className="min-h-11 rounded-full border px-3 text-sm disabled:opacity-40">Move down</button></>}{index !== coverIndex && colors.includes(groupColors.get(image.groupId)) && <button type="button" onClick={() => makeCover(index)} className="min-h-11 rounded-full border px-3 text-sm">Make cover</button>}</div>}
    </article>;
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saveInFlight.current || uploadCount.current || modelBusy) return;
    setError('');
    const price = Number(form.price);
    const salePrice = form.salePrice === '' ? null : Number(form.salePrice);
    if (salePrice !== null && (salePrice <= 0 || salePrice >= price)) { setError('Sale price must be above zero and less than the regular price.'); return; }
    if (form.isActive && form.images.length === 0) { setError('Add at least one image before publishing this product.'); return; }
    const variants = form.variants.map((variant) => ({ ...(variant.id ? { id: variant.id } : { stock: Number(variant.stock) || 0 }), sku: variant.sku.trim().toUpperCase(), size: variant.size.trim(), color: variant.color.trim(), customization: variant.customization, isActive: variant.isActive !== false }));
    if (form.name.trim().length < 2 || form.description.trim().length < 10) { setError('Enter a product name of at least 2 characters and a description of at least 10 characters.'); return; }
    if (variants.some((variant) => !variant.size || !variant.color || variant.sku.length < 2)) { setError('Enter a size, color and SKU of at least two characters for every variant.'); return; }
    if (variants.length > 100) { setError('A product can have at most 100 variants.'); return; }
    const visibleGroups = variantGroups.filter((group) => !removedColorGroups.has(group.key));
    if (new Set(visibleGroups.map((group) => group.color.trim().toLowerCase())).size !== visibleGroups.length) {
      setError('Use Add size to add another size to an existing color. Each color should appear once.'); return;
    }
    if (!variants.length) { setError('Add at least one size before saving the product.'); return; }
    if (form.isActive && !variants.some((variant) => variant.isActive)) { setError('Activate at least one size before publishing this product.'); return; }
    const activeColors = [...new Set(variants.filter((variant) => variant.isActive).map((variant) => variant.color.toLowerCase()))];
    const missingColorImages = activeColors.filter((color) => !form.images.some((image) => groupColors.get(image.groupId)?.toLowerCase() === color));
    if (form.isActive && missingColorImages.length) { setError(`Add at least one separate image for each color: ${missingColorImages.join(', ')}.`); return; }
    if (new Set(variants.map((variant) => variant.sku)).size !== variants.length) { setError('SKUs must be unique.'); return; }
    if (new Set(variants.map((variant) => `${variant.size}|${variant.color}`.toLowerCase())).size !== variants.length) { setError('Each size and color pair can appear once.'); return; }
    saveInFlight.current = true;
    setSaving(true);
    try {
      const pendingImages = form.images.filter((image) => image.status === 'local' || image.status === 'error');
      const uploads = await Promise.allSettled(pendingImages.map((image) => uploadImage(image.id)));
      const failedUpload = uploads.find((result) => result.status === 'rejected');
      if (failedUpload) throw failedUpload.reason;
      const uploadedResults = uploads.map((result) => result.value);
      const uploadedById = new Map(uploadedResults.map((image) => [image.id, image]));
      const uploadedImages = form.images.map((image) => uploadedById.get(image.id) || image).filter((image) => image.status === 'done');
      if (form.isActive && !uploadedImages.length) { setError('Upload at least one image before publishing this product.'); return; }
      const variantColors = [...new Map(variants.filter((variant) => variant.isActive).map((variant) => variant.color).filter(Boolean).map((color) => [color.toLowerCase(), color])).values()];
      const defaultColor = variantColors.find((color) => color.toLowerCase() === form.defaultColor.toLowerCase()) || variantColors[0] || variants[0].color;
      const body = { name: form.name.trim(), description: form.description.trim(), category: form.category, price, ...(id || salePrice !== null ? { salePrice } : {}), defaultColor, images: uploadedImages.map(({ url, publicId, alt, groupId }) => ({ url, publicId, alt: (alt?.trim() || form.name.trim()).slice(0, 160), color: groupColors.get(groupId) })), variants, isActive: form.isActive, isFeatured: form.isFeatured };
      if (form.modelUrl || id) body.modelUrl = form.modelUrl || null;
      if (id) await admin.product(id, body); else await admin.createProduct(body);
      navigate('/admin/products');
    } catch (reason) { setError(reason.message); }
    finally { saveInFlight.current = false; setSaving(false); }
  };

  if (loadError) return <PageState type="error" message={loadError} retry={loadData} />;
  if (loading) return <PageState label="Loading product…" retry={loadData} />;
  if (!categories.length) return <section><h1 className="font-serif text-3xl">Create a collection first</h1><Link className="mt-4 inline-block rounded-full bg-gold px-5 py-3" to="/admin/categories">Manage collections</Link></section>;
  const hidden = hiddenCollections(categories);
  return <form onSubmit={submit} className="mx-auto max-w-4xl">
    <div className="mb-6"><p className="text-sm uppercase tracking-[.18em] text-walnut">Catalog</p><h1 className="font-serif text-4xl">{id ? 'Edit product' : 'New product'}</h1></div>
    {error && <p ref={alertRef} role="alert" className="mb-4 rounded-2xl bg-maroon/10 p-3 text-maroon">{error}</p>}
    <fieldset disabled={saving} className="min-w-0">
    <div className="grid gap-5 rounded-3xl border border-charcoal/10 bg-white p-5 md:grid-cols-2">
      <AdminField label="Name" required><input required minLength="2" maxLength="200" placeholder="e.g. Mint Temple Border Saree" value={form.name} onChange={(event) => change('name', event.target.value)} className="field" /></AdminField>
      <AdminField label="Category" required><select required value={form.category?.id || form.category} onChange={(event) => selectCategory(event.target.value)} className="field"><option value="">Choose category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.parentName ? `${category.parentName} / ` : ''}{category.name}{hidden.has(category.id) ? ' (hidden)' : ''}</option>)}</select></AdminField>
      {form.isActive && hidden.has(form.category) && <p className="rounded-xl bg-peach/50 p-3 text-sm md:col-span-2">This product will stay hidden until the collection and its parents are visible.</p>}
      <AdminField label="Description" required className="md:col-span-2"><textarea required minLength="10" maxLength="5000" value={form.description} onChange={(event) => change('description', event.target.value)} className="field min-h-28" /></AdminField>
      <AdminField label="Price" required><div className="relative"><span aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-charcoal/70">₹</span><input required min="0.01" type="number" inputMode="decimal" step="0.01" value={form.price} onChange={(event) => change('price', event.target.value)} className="field pl-9" /></div></AdminField>
      <AdminField label="Sale price" optional hint="Leave empty if not on sale."><div className="relative"><span aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-charcoal/70">₹</span><input min="0.01" type="number" inputMode="decimal" step="0.01" value={form.salePrice} onChange={(event) => change('salePrice', event.target.value)} className="field pl-9" /></div></AdminField>
      <AdminField label="Default color" optional hint="Shown first when shoppers haven't chosen a color."><select value={selectedDefault} onChange={(event) => change('defaultColor', event.target.value)} className="field"><option value="">Use first color</option>{colors.map((color) => <option key={color} value={color}>{color}</option>)}</select></AdminField>
      <label className="flex min-h-11 items-center gap-2 text-sm font-medium"><input className="accent-gold" type="checkbox" checked={form.isActive} onChange={(event) => change('isActive', event.target.checked)} />Active in storefront</label>
      <label className="flex min-h-11 items-center gap-2 text-sm font-medium"><input className="accent-gold" type="checkbox" checked={form.isFeatured} onChange={(event) => change('isFeatured', event.target.checked)} />Featured product <span className="font-normal text-charcoal/70">(optional)</span></label>
    </div>

    <section className="mt-5 rounded-3xl border border-charcoal/10 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-serif text-2xl">Variants</h2><p className="text-sm text-charcoal/70">Add sizes under each color. Every size has its own SKU and stock. Opening stock is set once, then changed with Restock.</p></div><button type="button" onClick={addColorGroup} className="min-h-11 rounded-full border border-charcoal/20 px-4">Add color</button></div>
      <div className="mt-4 space-y-4">{variantGroups.filter((group) => !removedColorGroups.has(group.key)).map((group, groupIndex) => { const colorImages = form.images.filter((image) => image.groupId === group.key); const colorUploadId = `${uploadInputId}-color-${groupIndex}`; return <section key={group.key} className="rounded-2xl border border-charcoal/10 bg-cream p-3"><div className="flex flex-wrap items-end justify-between gap-3"><label className="min-w-48 flex-1 text-sm font-medium">Color<input className="field" maxLength="50" value={group.color} onFocus={() => { if (!groupColorOriginals.current.has(group.key)) groupColorOriginals.current.set(group.key, group.color); }} onChange={(event) => changeGroupColor(group.indices, event.target.value)} onBlur={(event) => renameGroupColor(group, event.target.value)} placeholder="e.g. Green" required /></label><div className="flex gap-2"><button type="button" onClick={() => addSizeToGroup(group)} className="min-h-11 rounded-full border border-charcoal/20 px-4 text-sm">Add size</button><button type="button" onClick={() => removeColorGroup(group)} className="min-h-11 rounded-full border border-maroon px-4 text-sm text-maroon">Remove color</button></div></div>
        <div className="mt-4"><p className="mb-2 text-sm font-medium">Photos for {group.color || 'this color'}</p><label htmlFor={colorUploadId} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); addFiles(event.dataTransfer.files, group); }} className={`block cursor-pointer rounded-2xl border-2 border-dashed p-5 text-center text-sm text-charcoal/75 focus-within:ring-2 focus-within:ring-gold ${dragging ? 'border-gold bg-gold/10' : 'border-charcoal/25'} ${!group.color.trim() || uploading ? 'cursor-not-allowed opacity-60' : ''}`}><p>Drag {group.color || 'color'} images here or choose files</p><p className="mt-1 text-xs text-charcoal/70">Up to 8 product images · under 25 MB before resize · under 5 MB after WebP conversion</p><p className="mt-1 text-xs text-charcoal/70">Recommended 1200×1600px (3:4); images under 800px on the short side show a warning.</p><input id={colorUploadId} className="sr-only" type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={uploading || !group.color.trim()} onChange={(event) => { addFiles(event.target.files, group); event.target.value = ''; }} /></label>{!colorImages.length && group.color.trim() && <p className="mt-2 text-sm text-walnut">Add at least one separate photo for {group.color}; another color’s photos won’t be shared.</p>}<div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{colorImages.map((image, colorPosition) => renderImageCard(image, form.images.indexOf(image), colorPosition, colorImages.length))}</div></div>
        <div className="mt-3 space-y-2">{group.indices.map((index) => { const variant = form.variants[index]; return <div key={variant.id || `new-${index}`} className="grid gap-2 rounded-xl bg-white p-3 sm:grid-cols-3 xl:grid-cols-[repeat(3,minmax(0,1fr))_auto_auto]"><label className="text-sm font-medium">SKU<input className="field" minLength="2" maxLength="80" value={variant.sku} onChange={(event) => changeVariant(index, 'sku', event.target.value)} required /></label><label className="text-sm font-medium">Size<input className="field" maxLength="40" value={variant.size} onChange={(event) => changeVariant(index, 'size', event.target.value)} placeholder="e.g. A" required /></label>{!variant.id && <label className="text-sm font-medium">Opening stock<input className="field" type="number" min="0" step="1" value={variant.stock ?? 0} onChange={(event) => changeVariant(index, 'stock', event.target.value)} /></label>}{variant.id && <span className="self-center text-sm text-charcoal/70">Stock: {variant.stock}</span>}<label className="flex min-h-11 items-center gap-2 self-end text-sm font-medium"><input className="accent-gold" type="checkbox" checked={variant.isActive !== false} onChange={(event) => toggleVariantActive(index, group, event.target.checked)} />Active</label>{!variant.id && <button type="button" disabled={form.variants.length <= 1} onClick={() => removeSize(index, group)} className="min-h-11 self-end rounded-full border border-maroon px-3 text-sm text-maroon disabled:opacity-40">Remove</button>}</div>; })}</div>
      </section>; })}</div>
    </section>
    <ModelUpload url={form.modelUrl} onChange={(url) => change('modelUrl', url)} onBusy={setModelBusy} />
    </fieldset>
    <div className="mt-6 flex flex-wrap items-center gap-4"><button disabled={saving || uploading || modelBusy} className="min-h-11 rounded-full bg-gold px-6 font-medium disabled:opacity-60">{saving ? 'Saving…' : 'Save product'}</button><Link to="/admin/products" aria-disabled={saving} onClick={(event) => { if (saveInFlight.current || (isDirty && !window.confirm('Discard your unsaved product changes?'))) event.preventDefault(); }} className="min-h-11 content-center px-4 underline">Cancel</Link></div>
  </form>;
}
