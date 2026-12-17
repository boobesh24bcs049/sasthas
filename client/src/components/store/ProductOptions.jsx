import { useState } from 'react';

export function useProductOptions(product, { color, onColorChange, preferInStock = false, requireSizeChoice = false } = {}) {
  const [requestedColor, setRequestedColor] = useState('');
  const [requestedVariant, setRequestedVariant] = useState('');
  const active = product?.variants?.filter((variant) => variant.isActive !== false) || [];
  const groups = new Map();
  for (const variant of active) {
    const key = variant.color?.trim().toLowerCase();
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, { key, color: variant.color.trim(), variants: [] });
    groups.get(key).variants.push(variant);
  }

  const defaultGroup = groups.get(product?.defaultColor?.trim().toLowerCase()) || groups.values().next().value;
  const orderedGroups = defaultGroup ? [defaultGroup, ...Array.from(groups.values()).filter((entry) => entry !== defaultGroup)] : [];
  const inStock = active.filter((variant) => variant.stock > 0);
  const initialGroup = groups.get(color?.trim().toLowerCase())
    || (preferInStock && orderedGroups.find((entry) => entry.variants.some((variant) => variant.stock > 0)))
    || defaultGroup;
  const group = groups.get(requestedColor) || initialGroup;
  const sizes = group?.variants || [];
  const available = sizes.filter((variant) => variant.stock > 0);
  const autoSelect = available.length === 1
    && (!requireSizeChoice || available[0].size.trim().toLowerCase() === 'one size');
  const selected = available.find((variant) => variant._id === requestedVariant)
    || (!requestedVariant && autoSelect ? available[0] : null);

  function chooseColor(key) {
    if (onColorChange) onColorChange(key);
    else setRequestedColor(key);
    setRequestedVariant('');
  }

  return {
    groups: orderedGroups,
    defaultColor: defaultGroup?.color,
    initialGroup,
    group,
    sizes,
    selected,
    availableCount: available.length,
    hasStock: inStock.length > 0,
    chooseColor,
    chooseSize: setRequestedVariant,
    reset: () => { setRequestedColor(''); setRequestedVariant(''); },
  };
}

export function ProductOptions({ options, disabled = false, onChange }) {
  if (!options.group) return <p className="text-sm text-charcoal/70">This product is currently unavailable.</p>;

  return <div className="space-y-5 [overflow-wrap:anywhere]">
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="text-sm font-semibold">Colour <span className="font-normal text-charcoal/75">· {options.group.color}</span></legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.groups.map((group) => {
          const chosen = options.group.key === group.key;
          const soldOut = !group.variants.some((variant) => variant.stock > 0);
          return <button
            type="button"
            key={group.key}
            aria-pressed={chosen}
            onClick={() => {
              if (chosen) return;
              options.chooseColor(group.key);
              onChange?.();
            }}
            className={`min-h-11 rounded-lg border px-4 py-2 text-sm ${chosen ? 'border-maroon bg-maroon text-white' : 'border-charcoal/20 bg-white hover:border-maroon'}`}
          >
            {group.color}{soldOut && <span className="text-xs"> · Sold out</span>}
          </button>;
        })}
      </div>
    </fieldset>
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="text-sm font-semibold">Size</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.sizes.map((variant) => {
          const chosen = options.selected?._id === variant._id;
          return <button
            type="button"
            key={variant._id}
            disabled={variant.stock <= 0}
            aria-label={variant.stock <= 0 ? `${variant.size}, sold out` : undefined}
            aria-pressed={chosen}
            onClick={() => {
              if (chosen) return;
              options.chooseSize(variant._id);
              onChange?.();
            }}
            className={`min-h-11 min-w-11 rounded-lg border px-3 py-2 text-sm disabled:cursor-not-allowed ${variant.stock <= 0 ? 'border-charcoal/10 bg-cream text-charcoal/70 line-through' : chosen ? 'border-charcoal bg-charcoal text-white' : 'border-charcoal/20 bg-white hover:border-charcoal'}`}
          >{variant.size}</button>;
        })}
      </div>
      {options.availableCount === 0 && <p className="mt-2 text-sm text-maroon">
        {options.hasStock ? 'This colour is sold out. Choose another colour.' : 'All sizes are currently sold out.'}
      </p>}
    </fieldset>
  </div>;
}
