// Groups of extensions that switch on or off together, with one storage key per group
import { inOrder, putAsksFirstLast } from './disable-all.js';

const PREFIX = 'group:';
export const DEFAULT_EMOJI = '📁';

// Returns the first emoji in the text, or null
export function findEmoji(text) {
  const characters = [...new Intl.Segmenter().segment(text)].map(({ segment }) => segment);
  return characters.find(character => /\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|\u20E3/u.test(character)) ?? null;
}

export async function getGroups() {
  const stored = await chrome.storage.local.get(null);
  return Object.entries(stored)
    .filter(([key]) => key.startsWith(PREFIX))
    .map(([, group]) => group)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function saveGroup({ id = crypto.randomUUID(), name, emoji = DEFAULT_EMOJI, extensionIds }) {
  return chrome.storage.local.set({ [PREFIX + id]: { id, name, emoji, extensionIds } });
}

export function deleteGroup(id) {
  return chrome.storage.local.remove(PREFIX + id);
}

// Removes an extension from every group
export async function removeFromGroups(extensionId) {
  for (const group of await getGroups()) {
    if (!group.extensionIds.includes(extensionId)) continue;
    await saveGroup({ ...group, extensionIds: group.extensionIds.filter(id => id !== extensionId) });
  }
}

// Switches a group on or off, skipping locked extensions and SafeExtensions
export async function switchGroup({ extensionIds }, enabled) {
  const members = (await chrome.management.getAll()).filter(ext =>
    extensionIds.includes(ext.id) && ext.enabled !== enabled && ext.id !== chrome.runtime.id);
  const isLocked = ext => (enabled ? ext.mayEnable === false : !ext.mayDisable);

  const locked = members.filter(isLocked);
  const targets = putAsksFirstLast(members.filter(ext => !isLocked(ext)));
  const failed = await inOrder(targets, ext => chrome.management.setEnabled(ext.id, enabled));

  return { changed: targets.length - failed.length, locked, failed };
}
