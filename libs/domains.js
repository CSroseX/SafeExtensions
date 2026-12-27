// True for the domain itself and its subdomains, never for lookalikes
// such as "myfacebook.com".
export function isWithinDomain(host, domain) {
  return host === domain || host.endsWith(`.${domain}`);
}

// Splits a match pattern such as "*://*.example.com/*" into its host.
// Returns null for patterns without one, such as "<all_urls>" or "file:///*".
export function parsePatternHost(pattern) {
  const match = /^(?:\*|https?|wss?|ftp):\/\/([^/]+)/i.exec(pattern);
  if (!match) return null;

  const raw = match[1].toLowerCase().replace(/:(\d+|\*)$/, '');
  if (raw === '*') return null;

  const includesSubdomains = raw.startsWith('*.');
  const host = raw.replace(/^\*?\./, '');
  return host ? { host, includesSubdomains } : null;
}
