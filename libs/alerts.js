import { getChanges } from './storage.js';
import { describeChange } from './text.js';

// Keys in chrome.storage.local, with one mute key per extension
const MUTE_PREFIX = 'mute:';
const BADGE_KEY = 'alertBadge';
const DESKTOP_KEY = 'alertDesktop';
const DESKTOP_PERMISSION = { permissions: ['notifications'] };

export async function getMutedIds() {
  const stored = await chrome.storage.local.get(null);
  return new Set(Object.keys(stored)
    .filter(key => key.startsWith(MUTE_PREFIX))
    .map(key => key.slice(MUTE_PREFIX.length)));
}

export function setMuted(id, muted) {
  const key = MUTE_PREFIX + id;
  return muted ? chrome.storage.local.set({ [key]: true }) : chrome.storage.local.remove(key);
}

// Returns which optional alert channels are on
export async function getChannels() {
  const stored = await chrome.storage.local.get({ [BADGE_KEY]: true, [DESKTOP_KEY]: false });
  return {
    badge: stored[BADGE_KEY],
    desktop: stored[DESKTOP_KEY] && await chrome.permissions.contains(DESKTOP_PERMISSION)
  };
}

export async function setBadgeChannel(on) {
  await chrome.storage.local.set({ [BADGE_KEY]: on });
  await updateBadge();
}

// Switches desktop notifications on or off, and returns whether they are on
export async function setDesktopChannel(on) {
  // Saves the choice before Chrome asks for the permission
  const saved = chrome.storage.local.set({ [DESKTOP_KEY]: on });
  if (!on) {
    await saved;
    await chrome.permissions.remove(DESKTOP_PERMISSION);
    return false;
  }

  const granted = await chrome.permissions.request(DESKTOP_PERMISSION);
  await saved;
  if (!granted) await chrome.storage.local.set({ [DESKTOP_KEY]: false });
  return granted;
}

export async function updateBadge() {
  const [{ badge }, changes] = await Promise.all([getChannels(), getChanges()]);
  const unread = changes.filter(change => change.alert && !change.read).length;
  await chrome.action.setBadgeBackgroundColor({ color: '#b91c1c' });
  await chrome.action.setBadgeText({ text: badge && unread > 0 ? String(unread) : '' });
}

export async function announce(alerts) {
  await updateBadge();
  if (alerts.length === 0 || !(await getChannels()).desktop) return;

  await Promise.all(alerts.map(change => chrome.notifications.create({
    type: 'basic',
    iconUrl: chrome.runtime.getURL('assets/icons/icon-128.png'),
    title: change.name,
    message: describeChange(change)
  })));
}
