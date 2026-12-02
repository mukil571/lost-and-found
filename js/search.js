// Client-side filtering of the items loaded by listOpenItems().
// A college's open items easily fit in one query, so keyword, category,
// location and date filters run in the browser and need no extra indexes.

export function applyFilters(items, { q = "", category = "", location = "", from = "", to = "" } = {}) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return items.filter((it) => {
    if (category && it.category !== category) return false;
    if (location && it.location !== location) return false;
    if (from && it.date < from) return false; // dates are "YYYY-MM-DD", so string order = date order
    if (to && it.date > to) return false;
    if (words.length) {
      const haystack = `${it.title} ${it.description} ${it.category} ${it.location}`.toLowerCase();
      return words.every((w) => haystack.includes(w));
    }
    return true;
  });
}

/** Mirrors the filter form into the URL so a search can be bookmarked or shared. */
export function syncFiltersToUrl(type, filters) {
  const params = new URLSearchParams({ type });
  for (const [k, v] of Object.entries(filters)) if (v) params.set(k, v);
  history.replaceState(null, "", `?${params}`);
}
