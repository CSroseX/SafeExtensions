// "Turn all off" and "Restore", with one storage key per extension switched off
const PREFIX = 'restore:';

// Runs the action on one item at a time, and returns the items that failed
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

// Moves extensions that Chrome asks about first to the end
export function putAsksFirstLast(extensions) {
  const asksFirst = ext => Number(ext.disabledReason === 'permissions_increase');
  return [...extensions].sort((a, b) => asksFirst(a) - asksFirst(b));
}

// Returns the extensions still off since the last "Turn all off"
export async function getRestorable() {
  const stored = await chrome.storage.local.get(null);
  const extensions = await chrome.management.getAll();
  return extensions.filter(ext => !ext.enabled && stored[PREFIX + ext.id]);
}

// Removes an extension from what "Restore" switches back on
export function forgetRestore(id) {
  return chrome.storage.local.remove(PREFIX + id);
}

export async function disableAll() {
  const others = (await chrome.management.getAll())
    .filter(ext => ext.type === 'extension' && ext.enabled && ext.id !== chrome.runtime.id);
  const targets = others.filter(ext => ext.mayDisable);
  const locked = others.filter(ext => !ext.mayDisable);

  // Saves the list before switching anything off
  await chrome.storage.local.set(Object.fromEntries(targets.map(ext => [PREFIX + ext.id, true])));
  const failed = await inOrder(targets, ext => chrome.management.setEnabled(ext.id, false));
  await Promise.all(failed.map(ext => forgetRestore(ext.id)));

  return { changed: targets.length - failed.length, locked, failed };
}

export async function restoreAll() {
  const targets = putAsksFirstLast(await getRestorable());

  const failed = await inOrder(targets, async (ext) => {
    // Forgets the extension, also when Chrome refuses
    try {
      await chrome.management.setEnabled(ext.id, true);
    } finally {
      await forgetRestore(ext.id);
    }
  });

  return { changed: targets.length - failed.length, failed };
}
