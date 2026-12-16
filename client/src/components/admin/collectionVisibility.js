// Hiding a parent also hides every nested collection on the storefront.
export function hiddenCollections(categories) {
  const byId = new Map(categories.map((item) => [item.id, item]));
  const hidden = new Set();
  for (const category of categories) {
    let item = category;
    const seen = new Set();
    while (item) {
      if (!item.isActive || seen.has(item.id)) {
        hidden.add(category.id);
        break;
      }
      seen.add(item.id);
      item = byId.get(item.parent?.id || item.parent);
    }
  }
  return hidden;
}
