let trackerDomains = [];

// Returns the domains in data/tracker-domains.json
export async function loadTrackerDB() {
  if (trackerDomains.length > 0) return trackerDomains;

  try {
    const url = chrome.runtime.getURL('data/tracker-domains.json');
    const res = await fetch(url);
    const json = await res.json();
    trackerDomains = json.domains || [];
  } catch (err) {
    console.error('Failed to load tracker list:', err);
    trackerDomains = [];
  }

  return trackerDomains;
}
