// Remembers which extensions "Turn all off" switched off, so they can be
// switched back on later, even after a browser restart. Each ID has its own
// storage key, so the popup and service worker can't overwrite each other.
const PREFIX = 'restore:';

export const inOrder = async (items, action) => {
  const failed = [];
  for (const item of items) {
    try {
      await action(item);
    } catch (error) {
      console.error(`Switching ${item.name} failed:`, error);
      failed.push(item);
    }
  }
  return failed;
};

// Chrome asks the user before switching these on, which can close the popup, so do them last
export function putAsksFirstLast(extensions) {
  const asksFirst = ext => Number(ext.disabledReason === 'permissions_increase');
  return [...extensions].sort((a, b) => asksFirst(a) - asksFirst(b));
}

// Extensions still off since the last "Turn all off"
export async function getRestorable() {
  const stored = await chrome.storage.local.get(null);
  const extensions = await chrome.management.getAll();
  return extensions.filter(ext => !ext.enabled && stored[PREFIX + ext.id]);
}

// Call when an extension is switched on or removed by any route
export function forgetRestore(id) {
  return chrome.storage.local.remove(PREFIX + id);
}

export async function disableAll() {
  const others = (await chrome.management.getAll())
    .filter(ext => ext.type === 'extension' && ext.enabled && ext.id !== chrome.runtime.id);
  const targets = others.filter(ext => ext.mayDisable);
  const locked = others.filter(ext => !ext.mayDisable);

  // Save first: if the popup closes halfway, everything can still be restored
  await chrome.storage.local.set(Object.fromEntries(targets.map(ext => [PREFIX + ext.id, true])));
  const failed = await inOrder(targets, ext => chrome.management.setEnabled(ext.id, false));
  await Promise.all(failed.map(ext => forgetRestore(ext.id)));

  return { changed: targets.length - failed.length, locked, failed };
}

export async function restoreAll() {
  const targets = putAsksFirstLast(await getRestorable());

  const failed = await inOrder(targets, async (ext) => {
    // Forgotten even if Chrome refuses, or "Restore" would never go away
    try {
      await chrome.management.setEnabled(ext.id, true);
    } finally {
      await forgetRestore(ext.id);
    }
  });

  return { changed: targets.length - failed.length, failed };
}
