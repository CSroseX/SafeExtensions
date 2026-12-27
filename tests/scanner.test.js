// Runs the real service worker, scanner and storage on a fake Chrome.
import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';

import { getMutedIds, setBadgeChannel, setMuted, updateBadge } from '../libs/alerts.js';
import { getAllScans, getChanges, markChangesRead, saveScan } from '../libs/storage.js';

const listeners = {};
const event = name => ({ addListener: (listener) => { listeners[name] = listener; } });
const state = { extensions: [], stored: {}, badge: '', notifications: [], mayNotify: false };

globalThis.fetch = async () => ({ ok: true, json: async () => ({ domains: [] }) });
globalThis.chrome = {
  runtime: {
    id: 'self',
    getURL: path => path,
    sendMessage: async () => {},
    onInstalled: event('installed'),
    onStartup: event('startup'),
    onMessage: event('message')
  },
  i18n: { getUILanguage: () => 'en-US' },
  management: {
    getAll: async () => structuredClone(state.extensions),
    getPermissionWarningsById: async id => state.extensions.find(ext => ext.id === id).warnings ?? [],
    getPermissionWarningsByManifest: async () => [],
    onEnabled: event('onEnabled'),
    onDisabled: event('onDisabled'),
    onInstalled: event('onInstalled'),
    onUninstalled: event('onUninstalled')
  },
  storage: {
    local: {
      get: async defaults => ({ ...defaults, ...state.stored }),
      set: async (items) => { Object.assign(state.stored, items); },
      remove: async (key) => { delete state.stored[key]; }
    }
  },
  permissions: { contains: async () => state.mayNotify },
  action: {
    setBadgeText: async ({ text }) => { state.badge = text; },
    setBadgeBackgroundColor: async () => {}
  },
  notifications: { create: async (options) => { state.notifications.push(options); } }
};
await import('../background/service-worker.js');

const rescan = () => new Promise((resolve) => { listeners.message({ action: 'rescan' }, null, resolve); });

// Starts each test with "a" and "b" known and no changes recorded
async function start() {
  Object.assign(state, { extensions: [], stored: {}, notifications: [], mayNotify: false });
  await rescan();
  state.extensions = ['a', 'b'].map(id => ({
    id, name: id, type: 'extension', version: '1.0', enabled: true, permissions: [], hostPermissions: []
  }));
  await rescan();
  assert.deepEqual(await getChanges(), []);
}

const update = (id, changes) => Object.assign(state.extensions.find(ext => ext.id === id), changes);
const alerts = async () => (await getChanges()).filter(change => change.alert);

test('G1 and G4: the events and popup scans of one update give one alert', async () => {
  await start();
  update('a', { version: '2.0', permissions: ['cookies'] });

  // What Chrome sent for a real update, with the popup open
  for (const name of ['onDisabled', 'onEnabled', 'onInstalled']) await listeners[name]({ id: 'a' });
  await Promise.all([rescan(), rescan(), rescan()]);
  await new Promise(resolve => setTimeout(resolve, 700));
  await rescan();

  assert.equal((await getChanges()).length, 1);
  assert.equal((await alerts()).length, 1);
  assert.equal(state.badge, '1');
});

test('G1: a change made while Chrome was closed is found at the next start', async () => {
  await start();
  update('a', { version: '2.0', permissions: ['cookies'] });
  await listeners.startup();
  await listeners.startup();
  assert.equal((await alerts()).length, 1);
});

test('G5: records saved by v1 are completed without an alert', async () => {
  await start();
  await saveScan({ extensionId: 'a', name: 'a', version: '1.0', permissions: [], riskScore: 5 });
  update('a', { version: '2.0', permissions: ['cookies'] });
  await listeners.installed();
  assert.deepEqual(await getChanges(), []);

  update('a', { version: '3.0', permissions: ['cookies', 'history'] });
  await rescan();
  assert.equal((await alerts()).length, 1);
});

test('muting keeps the history but silences every channel, until unmuted', async () => {
  await start();
  state.mayNotify = true;
  state.stored.alertDesktop = true;
  await setMuted('a', true);
  update('a', { version: '2.0', permissions: ['cookies'] });
  await rescan();
  assert.equal((await getChanges()).length, 1);
  assert.deepEqual([await alerts(), state.badge, state.notifications], [[], '', []]);

  await setMuted('a', false);
  update('a', { version: '3.0', permissions: ['cookies', 'history'] });
  await rescan();
  assert.equal((await alerts()).length, 1);
  assert.equal(state.badge, '1');
  assert.equal(state.notifications.length, 1);
});

test('each channel can be switched off, and desktop needs both the setting and the permission', async () => {
  await start();
  await setBadgeChannel(false);
  state.mayNotify = true;
  update('a', { version: '2.0', permissions: ['cookies'] });
  await rescan();
  assert.equal((await alerts()).length, 1);
  assert.deepEqual([state.badge, state.notifications.length], ['', 0]);

  await setBadgeChannel(true);
  assert.equal(state.badge, '1');

  state.mayNotify = false;
  state.stored.alertDesktop = true;
  update('b', { version: '2.0', permissions: ['cookies'] });
  await rescan();
  assert.deepEqual([state.badge, state.notifications.length], ['2', 0]);

  await markChangesRead((await alerts()).map(alert => alert.id));
  await updateBadge();
  assert.equal(state.badge, '');
});

test('uninstalling deletes the record, history and mute setting', async () => {
  await start();
  update('a', { version: '2.0', permissions: ['cookies'] });
  await rescan();
  await setMuted('a', true);
  state.extensions = state.extensions.filter(ext => ext.id !== 'a');
  await rescan();

  assert.deepEqual((await getAllScans()).map(scan => scan.extensionId), ['b']);
  assert.deepEqual(await getChanges(), []);
  assert.equal((await getMutedIds()).size, 0);
  assert.equal(state.badge, '');
});

test('if one extension fails, alerts for the others still arrive', async (t) => {
  t.mock.method(console, 'error', () => {});
  await start();
  update('a', { version: '2.0', permissions: ['cookies'] });
  const original = chrome.management.getPermissionWarningsById;
  chrome.management.getPermissionWarningsById = async (id) => {
    if (id === 'b') throw new Error('gone');
    return original(id);
  };
  assert.equal((await rescan()).success, false);
  chrome.management.getPermissionWarningsById = original;
  assert.equal(state.badge, '1');
  assert.equal((await rescan()).success, true);
  assert.equal((await alerts()).length, 1);
});
