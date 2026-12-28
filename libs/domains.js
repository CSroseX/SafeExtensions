// True for the domain itself and its subdomains
export function isWithinDomain(host, domain) {
  return host === domain || host.endsWith(`.${domain}`);
}

// Returns the host of a match pattern such as "*://*.example.com/*", or null if it has none
export function parsePatternHost(pattern) {
  const match = /^(?:\*|https?|wss?|ftp):\/\/([^/]+)/i.exec(pattern);
  if (!match) return null;

  const raw = match[1].toLowerCase().replace(/:(\d+|\*)$/, '');
  if (raw === '*') return null;

  const includesSubdomains = raw.startsWith('*.');
  const host = raw.replace(/^\*?\./, '');
  return host ? { host, includesSubdomains } : null;
}
