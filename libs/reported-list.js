// The list of extensions that security researchers reported as malware or
// spyware. It is compared on this device: only the download itself uses the
// internet, and it sends nothing about the user's extensions.
export const LIST_URL = 'https://raw.githubusercontent.com/CSroseX/SafeExtensions/reported-list/reported-extensions.json';

const CACHE = 'reported-list';
const CHECKED_KEY = 'reportedListCheckedAt';
const ONE_DAY = 24 * 60 * 60 * 1000;
let download = null;

const isList = list => typeof list?.updated === 'string' &&
  typeof list.extensions === 'object' && Object.keys(list.extensions ?? {}).length > 0;

// The last good list, or null if none was downloaded yet
export async function getReportedList() {
  try {
    const saved = await (await caches.open(CACHE)).match(LIST_URL);
    return saved ? await saved.json() : null;
  } catch (error) {
    console.error('Reading the reported list failed:', error);
    return null;
  }
}

// Downloads the list if the saved one is a day old. Returns true if there is a new one.
export function refreshReportedList() {
  download ??= downloadList().finally(() => { download = null; });
  return download;
}

async function downloadList() {
  try {
    const { [CHECKED_KEY]: checkedAt } = await chrome.storage.local.get({ [CHECKED_KEY]: 0 });
    const age = Date.now() - checkedAt;
    if (age >= 0 && age < ONE_DAY) return false;

    const response = await fetch(LIST_URL, {
      cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) throw new Error(`status ${response.status}`);
    const text = await response.text();
    if (!isList(JSON.parse(text))) throw new Error('not a list');

    // Saved only once it is known to be good
    await (await caches.open(CACHE)).put(LIST_URL, new Response(text));
    await chrome.storage.local.set({ [CHECKED_KEY]: Date.now() });
    return true;
  } catch (error) {
    // Normal without internet, so not logged as an error. The next scan tries again.
    console.info('The reported list was not updated:', error.message);
    return false;
  }
}

function isWebLink(text) {
  try {
    return new URL(text).protocol === 'https:';
  } catch (_error) {
    return false;
  }
}

// The list comes from the internet, so only known values are used
export function findReport(list, extensionId) {
  const entry = Object.hasOwn(list.extensions, extensionId) ? list.extensions[extensionId] : null;
  if (!entry || !['malware', 'spyware'].includes(entry.reason) || !isWebLink(entry.source)) return null;
  return {
    reason: entry.reason,
    source: entry.source,
    version: typeof entry.version === 'string' ? entry.version : null
  };
}
