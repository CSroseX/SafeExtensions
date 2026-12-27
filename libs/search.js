// True if the name contains the search text, ignoring case and outer spaces
export function matchesName(name, query) {
  return (name || '').toLowerCase().includes(query.trim().toLowerCase());
}
