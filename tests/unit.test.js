import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { describeAccess } from '../background/access-facts.js';
import { compareRecords } from '../background/changes.js';
import { PERMISSION_FACTS } from '../background/constants.js';
import { getAllSitesWarning, getWarnings } from '../libs/chrome-api.js';
import { generateCSV } from '../libs/csv.js';
import { disableAll, forgetRestore, getRestorable, restoreAll } from '../libs/disable-all.js';
import { isWithinDomain, parsePatternHost } from '../libs/domains.js';
import { deleteGroup, findEmoji, getGroups, removeFromGroups, saveGroup, switchGroup } from '../libs/groups.js';
import { findReport } from '../libs/reported-list.js';
import { matchesName } from '../libs/search.js';
import { describeChange } from '../libs/text.js';
import { checkEntries, download, parseCSV, selectEntries } from '../scripts/build-reported-list.js';

const readJSON = path => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), 'utf-8'));

// Data recorded from chrome.management in Chromium
const { allSitesWarning, extensions } = readJSON('./test-data.json');
const trackerDomains = readJSON('../data/tracker-domains.json').domains;

function describe(name) {
  const ext = extensions.find(e => e.name === name);
  assert.ok(ext, `no recorded extension called "${name}"`);
  return describeAccess(ext, { ...ext, allSitesWarning, trackerDomains });
}
const factIds = name => describe(name).facts.map(fact => fact.id);
const factTexts = name => describe(name).facts.map(fact => fact.text);

test('popular extensions show the expected facts', () => {
  const expected = {
    'AdBlock — block ads across the web': ['all-sites', 'webRequest', 'tabs', 'declarativeNetRequestWithHostAccess'],
    'Adblock Plus - free ad blocker': ['all-sites', 'webRequest', 'tabs', 'declarativeNetRequestWithHostAccess'],
    'Bitwarden Password Manager': ['all-sites', 'webRequest', 'tabs', 'clipboardRead', 'clipboardWrite'],
    'ColorZilla': ['all-sites', 'tabs'],
    'Dark Reader': ['all-sites'],
    'Google Docs Offline': ['some-sites'],
    'Google Translate': ['all-sites'],
    'Grammarly: AI Writing Assistant and Grammar Checker App': ['all-sites', 'cookies', 'tabs'],
    'Honey: Automated Coupons & Rewards': ['all-sites', 'cookies', 'webRequest'],
    'Keepa - Amazon Price Tracker': ['some-sites', 'cookies', 'webRequest', 'declarativeNetRequestWithHostAccess'],
    'LastPass: Free Password Manager': ['all-sites', 'cookies', 'webRequest', 'tabs', 'declarativeNetRequest'],
    'Loom – Screen Recorder & Screen Capture': ['all-sites', 'cookies', 'webRequest', 'webNavigation', 'desktopCapture', 'tabCapture'],
    'MetaMask': ['all-sites', 'cookies', 'webRequest'],
    'Momentum': ['chrome-warning'],
    'React Developer Tools': ['all-sites', 'tabs'],
    'SafeExtensions': ['management'],
    'Tampermonkey': ['all-sites', 'cookies', 'webRequest', 'userScripts', 'tabs', 'clipboardWrite', 'declarativeNetRequestWithHostAccess'],
    'uBlock Origin Lite': ['all-sites', 'userScripts', 'declarativeNetRequest'],
    'Volume Master': ['all-sites', 'tabs', 'tabCapture'],
    'Wappalyzer - Technology profiler': ['all-sites', 'cookies', 'webRequest', 'tabs']
  };
  for (const [name, ids] of Object.entries(expected)) {
    assert.deepEqual(factIds(name), ids, name);
  }
});

test('R1: access through content scripts is found', () => {
  assert.equal(describe('Google Translate').allSites, true);
  assert.equal(describe('cs all + host').allSites, true);
  assert.deepEqual(factTexts('cs one site'), ['Chrome says: "Read and change your data on www.youtube.com"']);
  assert.equal(describe('cs four sites').facts.length, 1);
});

test('R2: results hold facts only, with no score or verdict', () => {
  for (const { name } of extensions) {
    const result = describe(name);
    assert.deepEqual(Object.keys(result), ['allSites', 'facts']);
    for (const fact of result.facts) {
      assert.doesNotMatch(`${fact.text} ${fact.detail ?? ''}`, /\b(risk|risky|unsafe|dangerous|malicious|malware|steal)\b/i);
    }
  }
});

test('R3: every described permission produces its fact', () => {
  for (const permission of Object.keys(PERMISSION_FACTS)) {
    // Uses made-up data for the one permission that was not recorded
    const texts = permission === 'webRequestBlocking'
      ? describeAccess({ permissions: [permission] }).facts.map(fact => fact.text)
      : factTexts(`perm ${permission}`);
    assert.ok(texts.includes(PERMISSION_FACTS[permission].text), permission);
  }
});

test('an extension without special access has no facts', () => {
  for (const name of ['empty', 'perm storage', 'perm activeTab', 'perm notifications']) {
    assert.deepEqual(factIds(name), [], name);
  }
});

test('permissions we do not describe fall back to Chrome\'s warning', () => {
  assert.deepEqual(factTexts('perm ttsEngine'), ['Chrome says: "Read all text spoken using synthesized speech"']);
});

test('R6: plain access to facebook.com or linkedin.com is not a tracker', () => {
  for (const pattern of ['*://*.facebook.com/*', 'https://www.facebook.com/*', '*://*.linkedin.com/*', 'https://linkedin.com/*']) {
    const { facts } = describeAccess({ hostPermissions: [pattern] }, { trackerDomains });
    assert.ok(!facts.some(fact => fact.id === 'trackers'), pattern);
  }
  assert.ok(factIds('host tracker').includes('trackers'));
});

test('tracker list holds plain domains only, because Chrome drops paths', () => {
  for (const domain of trackerDomains) assert.match(domain, /^[a-z0-9.-]+$/);
});

test('R7: account sites match whole domains', () => {
  assert.ok(!factIds('host lookalike').includes('account-sites'));
  assert.ok(factIds('host facebook star').includes('account-sites'));

  const covers = pattern => describeAccess({ hostPermissions: [pattern] }).facts.some(fact => fact.id === 'account-sites');
  assert.equal(covers('*://*.google.com/*'), true);
  assert.equal(covers('https://google.com/*'), false);
  assert.equal(covers('https://facebook.com.evil.example/*'), false);
});

test('R8: updates from the Chrome and Edge stores are not flagged', () => {
  assert.deepEqual(factIds('update chrome'), []);
  assert.deepEqual(factIds('update edge'), []);
  // Its URL mentions clients2.google.com, but only as a parameter
  assert.deepEqual(factIds('update other'), ['update-source', 'update-http']);
});

test('domain helpers', () => {
  assert.equal(isWithinDomain('a.example.com', 'example.com'), true);
  assert.equal(isWithinDomain('myexample.com', 'example.com'), false);
  assert.deepEqual(parsePatternHost('*://*.example.com/*'), { host: 'example.com', includesSubdomains: true });
  assert.deepEqual(parsePatternHost('http://localhost:8545/*'), { host: 'localhost', includesSubdomains: false });
  for (const pattern of ['<all_urls>', 'file:///*', '*://*/*']) assert.equal(parsePatternHost(pattern), null);
});

test('warnings are compared in the browser\'s language', async (t) => {
  const all = 'सभी वेबसाइटों पर आपका डेटा पढ़ और बदल सकेगा';
  const youtube = 'www.youtube.com पर मौजूद आपका डेटा पढ़ और बदल सकता है';
  const byId = { translate: [all], video: [youtube], declared: [all] };
  globalThis.chrome = {
    management: {
      getPermissionWarningsById: async id => byId[id],
      getPermissionWarningsByManifest: async json =>
        JSON.parse(json).host_permissions.includes('<all_urls>') ? [all] : []
    }
  };
  t.after(() => delete globalThis.chrome);

  const context = async ext => ({ ...await getWarnings(ext), allSitesWarning: await getAllSitesWarning() });
  const translate = { id: 'translate', permissions: ['storage'], hostPermissions: [] };
  const video = { id: 'video', permissions: [], hostPermissions: [] };
  const declared = { id: 'declared', permissions: [], hostPermissions: ['<all_urls>'] };

  assert.equal(describeAccess(translate, await context(translate)).allSites, true);
  assert.deepEqual(describeAccess(video, await context(video)).facts.map(f => f.text), [`Chrome says: "${youtube}"`]);
  assert.deepEqual((await getWarnings(declared)).unexplainedWarnings, []);
});

test('if Chrome rejects the permission check, its warnings are shown as they are', async (t) => {
  globalThis.chrome = {
    management: {
      getPermissionWarningsById: async () => ['Some warning'],
      getPermissionWarningsByManifest: async () => { throw new Error('rejected'); }
    }
  };
  t.mock.method(console, 'error', () => {});
  t.after(() => delete globalThis.chrome);

  const ext = { id: 'x', permissions: [], hostPermissions: [] };
  const context = { ...await getWarnings(ext), allSitesWarning: await getAllSitesWarning() };
  assert.deepEqual(describeAccess(ext, context).facts.map(f => f.text), ['Chrome says: "Some warning"']);
});

test('search finds any part of a name', () => {
  const found = [['Dark Reader', 'reader'], ['Dark Reader', '  DARK '], ['Dark Reader', 'k r'], ['ÉCLAIR', 'éclair'], ['C++ (beta)', '++ ('], ['अनुवाद सहायक', 'सहायक']];
  for (const [name, query] of found) assert.ok(matchesName(name, query), `"${query}" in "${name}"`);

  assert.ok(matchesName('Dark Reader', '   '), 'an empty search shows everything');
  assert.ok(matchesName(undefined, ''));
  for (const query of ['light', '.*', 'darkreader']) assert.ok(!matchesName('Dark Reader', query), query);
});

test('CSV export escapes quotes and formulas', () => {
  const csv = generateCSV([{ name: '=HYPERLINK("x")', version: '1.0', enabled: true, allSites: false, facts: [{ text: 'A, b' }] }]);
  assert.equal(csv.split('\n')[1], '"\'=HYPERLINK(""x"")","1.0","On","No","A, b",""');
  assert.doesNotMatch(csv, /score|grade/i);
});

// Installs a small fake Chrome; pass the same storage again to simulate a restart
function fakeChrome(t, extensions, storage = {}) {
  globalThis.chrome = {
    runtime: { id: 'self' },
    management: {
      getAll: async () => extensions.map(ext => ({ type: 'extension', mayDisable: true, name: ext.id, ...ext })),
      setEnabled: async (id, enabled) => {
        const ext = extensions.find(e => e.id === id);
        if (ext.refuses) throw new Error('refused');
        ext.enabled = enabled;
      }
    },
    storage: {
      local: {
        get: async () => ({ ...storage }),
        set: async items => { Object.assign(storage, items); },
        remove: async key => { delete storage[key]; }
      }
    }
  };
  t.after(() => delete globalThis.chrome);
  return storage;
}
const on = extensions => extensions.filter(ext => ext.enabled).map(ext => ext.id);

test('turn all off, restart, restore: exactly the same extensions are on', async (t) => {
  const extensions = [
    { id: 'self', enabled: true },
    { id: 'a', enabled: true },
    { id: 'was-off', enabled: false },
    { id: 'b', enabled: true }
  ];
  const storage = fakeChrome(t, extensions);

  assert.equal((await disableAll()).changed, 2);
  assert.deepEqual(on(extensions), ['self']);

  fakeChrome(t, extensions, storage); // restart
  assert.equal((await restoreAll()).changed, 2);
  assert.deepEqual(on(extensions), ['self', 'a', 'b']);
  assert.deepEqual(storage, {});
});

test('turn all off skips locked extensions and themes, and names the locked ones', async (t) => {
  const extensions = [
    { id: 'locked', enabled: true, mayDisable: false },
    { id: 'theme', enabled: true, type: 'theme' },
    { id: 'a', enabled: true }
  ];
  fakeChrome(t, extensions);

  const { changed, locked } = await disableAll();
  assert.equal(changed, 1);
  assert.deepEqual(locked.map(ext => ext.id), ['locked']);
  assert.deepEqual(on(extensions), ['locked', 'theme']);
});

test('the list is saved before anything is switched off', async (t) => {
  const extensions = [{ id: 'a', enabled: true }, { id: 'b', enabled: true }];
  const storage = fakeChrome(t, extensions);
  let savedAtFirstSwitch;
  const { setEnabled } = chrome.management;
  chrome.management.setEnabled = (...args) => {
    savedAtFirstSwitch ??= Object.keys(storage).length;
    return setEnabled(...args);
  };

  await disableAll();
  assert.equal(savedAtFirstSwitch, 2);
});

test('an extension that refuses is reported and not left waiting to be restored', async (t) => {
  t.mock.method(console, 'error', () => {});
  const extensions = [{ id: 'a', enabled: true }, { id: 'stubborn', enabled: true, refuses: true }];
  fakeChrome(t, extensions);

  assert.deepEqual((await disableAll()).failed.map(ext => ext.id), ['stubborn']);
  assert.deepEqual((await getRestorable()).map(ext => ext.id), ['a']);

  extensions[0].refuses = true;
  assert.deepEqual((await restoreAll()).failed.map(ext => ext.id), ['a']);
  assert.deepEqual(await getRestorable(), []);
});

test('an extension switched on by hand is no longer restored', async (t) => {
  const extensions = [{ id: 'a', enabled: true }, { id: 'b', enabled: true }];
  fakeChrome(t, extensions);
  await disableAll();

  extensions[0].enabled = true;
  await forgetRestore('a'); // the service worker does this
  extensions[0].enabled = false; // later switched off by hand

  await restoreAll();
  assert.deepEqual(on(extensions), ['b']);
});

test('groups are saved, renamed and deleted, and leave other storage alone', async (t) => {
  const storage = fakeChrome(t, [], { 'restore:x': true });
  await saveGroup({ name: 'Work', extensionIds: ['a', 'b'] });
  await saveGroup({ name: 'Shopping', extensionIds: ['b'] });
  const [shopping, work] = await getGroups();
  assert.deepEqual([shopping.name, work.name], ['Shopping', 'Work']);

  await saveGroup({ ...work, name: 'Office' });
  assert.deepEqual((await getGroups()).map(group => group.name), ['Office', 'Shopping']);

  await removeFromGroups('b');
  assert.deepEqual((await getGroups()).map(group => group.extensionIds), [['a'], []]);

  await deleteGroup(shopping.id);
  await deleteGroup(work.id);
  assert.deepEqual(storage, { 'restore:x': true });
});

test('a group keeps its emoji, and any emoji can be pasted', async (t) => {
  fakeChrome(t, []);
  await saveGroup({ id: '1', name: 'A', extensionIds: ['a'] });
  await saveGroup({ id: '2', name: 'B', emoji: '🚀', extensionIds: ['a', 'b'] });
  await removeFromGroups('b');
  assert.deepEqual((await getGroups()).map(group => group.emoji), ['📁', '🚀']);

  for (const emoji of ['🤖', '👩‍💻', '🇮🇳', '👍🏽', '❤️', '1️⃣']) assert.equal(findEmoji(`my ${emoji}!`), emoji);
  for (const text of ['', 'work', '12#*', 'काम']) assert.equal(findEmoji(text), null, text);
});

test('a group switches only its own extensions, and never SafeExtensions', async (t) => {
  const extensions = [{ id: 'self', enabled: true }, { id: 'a', enabled: true }, { id: 'b', enabled: false }, { id: 'c', enabled: true }];
  fakeChrome(t, extensions);
  const group = { extensionIds: ['self', 'a', 'b', 'uninstalled'] };

  assert.equal((await switchGroup(group, false)).changed, 1);
  assert.deepEqual(on(extensions), ['self', 'c']);
  assert.equal((await switchGroup(group, true)).changed, 2);
  assert.deepEqual(on(extensions), ['self', 'a', 'b', 'c']);
  assert.equal((await switchGroup(group, true)).changed, 0);
});

test('a group skips locked extensions and reports those that refuse', async (t) => {
  t.mock.method(console, 'error', () => {});
  const extensions = [
    { id: 'forced on', enabled: true, mayDisable: false },
    { id: 'blocked', enabled: false, mayEnable: false },
    { id: 'stubborn', enabled: true, refuses: true },
    { id: 'a', enabled: true }
  ];
  fakeChrome(t, extensions);
  const group = { extensionIds: extensions.map(ext => ext.id) };

  const off = await switchGroup(group, false);
  assert.deepEqual([off.changed, off.locked.map(e => e.id), off.failed.map(e => e.id)], [1, ['forced on'], ['stubborn']]);
  const back = await switchGroup(group, true);
  assert.deepEqual([back.changed, back.locked.map(e => e.id)], [1, ['blocked']]);
});

test('the list job keeps only malicious extensions that link to a source', () => {
  const [a, b, c, d, e, f] = ['a', 'b', 'c', 'd', 'e', 'f'].map(letter => letter.repeat(32));
  const rows = parseCSV('\uFEFFextension_id,name,reason,source,version\r\n' + [
    `${b},"One, ""two""\nthree",Malware,https://example.com/b,1.2`,
    `${a},A,Spyware,https://example.com/a,`,
    `${c},C,Policy Violation,https://example.com/c,1`,
    `${d},D,Malware,Store Monitoring,1`,
    `${e},E,Malware,javascript:alert(1),1`,
    `${f},F,Malware,https://example.com/f,1`,
    'not-an-id,G,Malware,https://example.com/g,1'
  ].join('\r\n') + '\r\n');
  assert.equal(rows.length, 7);
  assert.equal(rows[0].name, 'One, "two"\nthree');
  assert.deepEqual(selectEntries(rows, [f]), {
    [a]: { reason: 'spyware', source: 'https://example.com/a' },
    [b]: { reason: 'malware', source: 'https://example.com/b', version: '1.2' }
  });
});

test('the list job refuses a list that looks broken', () => {
  const list = count => Object.fromEntries(Array.from({ length: count }, (_, i) => [i, {}]));
  assert.throws(() => checkEntries(list(0)));
  assert.throws(() => checkEntries(list(499)));
  assert.throws(() => checkEntries(list(700), list(1000)));
  assert.throws(() => checkEntries(list(2100), list(1000)));
  checkEntries(list(500));
  checkEntries(list(1100), list(1000));
});

test('the list job tries again when a download fails, then gives up', async (t) => {
  t.mock.method(console, 'log', () => {});
  const answers = [() => { throw new Error('offline'); }, () => new Response('', { status: 503 }), () => new Response('ok')];
  let tries = 0;
  t.mock.method(globalThis, 'fetch', async () => answers[tries++]());
  assert.equal(await download('https://example.com/', [0, 0, 0]), 'ok');
  assert.equal(tries, 3);

  tries = 0;
  await assert.rejects(download('https://example.com/', [0]), /503/);
});

test('only known values from the downloaded list are used', () => {
  const find = entry => findReport({ extensions: { x: entry } }, 'x');
  const good = { reason: 'malware', source: 'https://example.com/', version: '1.0' };
  assert.deepEqual(find({ ...good, extra: '<b>' }), good);
  assert.equal(find({ ...good, version: {} }).version, null);
  for (const bad of [null, 'text', {}, { ...good, reason: 'ugly' }, { ...good, source: 'javascript:alert(1)' }, { ...good, source: 5 }]) {
    assert.equal(find(bad), null);
  }
  assert.equal(findReport({ extensions: {} }, 'constructor'), null);
});

test('a report names the version it is about, and never claims we checked it', () => {
  const reported = { reason: 'malware', source: 'https://example.com/', version: '1.0' };
  const text = installedVersion => describeChange({ reported, installedVersion });
  assert.match(text('1.0'), /^This extension was reported as malware\. We haven't checked it ourselves/);
  assert.match(text('2.0'), /^Version 1\.0 was reported as malware\. You have 2\.0\./);
  assert.match(describeChange({ reported: null }), /No longer on the list/);
});

// Same shape as the records the scanner saves
const record = changes => ({
  extensionId: 'a', name: 'G2 Dummy', version: '1.0', enabled: true, disabledReason: null,
  permissions: ['storage'], hostPermissions: [], homepageUrl: '', warnings: [], otherWarnings: [],
  language: 'en-US', allSites: false, scannedAt: 1, ...changes
});
const EXAMPLE = 'Read and change your data on example.com';
const v1 = record({ warnings: [EXAMPLE], otherWarnings: [EXAMPLE] });
const v2 = { ...v1, version: '2.0', permissions: ['cookies', 'storage', 'webRequest'] };
const v3 = {
  ...v2, version: '3.0', enabled: false, disabledReason: 'permissions_increase',
  allSites: true, warnings: [allSitesWarning], otherWarnings: []
};

test('the updates recorded in the G2 test give one clear alert each', () => {
  const quiet = compareRecords(v1, v2);
  assert.equal(quiet.alert, true);
  assert.equal(describeChange(quiet), 'Updated from 1.0 to 2.0: it can now also read and change cookies on sites it can access, and see network requests on sites it can access.');

  const blocked = compareRecords(v2, v3);
  assert.equal(blocked.alert, true);
  assert.equal(describeChange(blocked), 'Updated from 2.0 to 3.0: it can now also read and change data on all sites (before: example.com). Chrome switched it off until you approve.');
});

test('G5: no entry without a complete earlier record', () => {
  assert.equal(compareRecords(undefined, v2), null);
  const fromV1 = { extensionId: 'a', name: 'G2 Dummy', version: '1.0', permissions: [], hostPermissions: [], riskScore: 3 };
  assert.equal(compareRecords(fromV1, v3), null);
});

test('version, name and lost access go to the history without an alert', () => {
  assert.equal(compareRecords(v2, { ...v2, scannedAt: 2, enabled: false }), null);
  for (const after of [
    { ...v2, version: '2.1' },
    { ...v2, version: '2.1', name: 'New name' },
    { ...v2, version: '2.1', permissions: ['storage'] },
    { ...v2, version: '2.1', warnings: [], otherWarnings: [] }
  ]) {
    assert.equal(compareRecords(v2, after).alert, false);
  }
  assert.equal(compareRecords(v3, { ...v2, version: '4.0' }).alert, false);
  assert.equal(describeChange(compareRecords(v2, v1)), 'Updated from 2.0 to 1.0: it can no longer read and change cookies on sites it can access, and see network requests on sites it can access.');
});

test('access changed without an update never alerts', () => {
  const change = compareRecords(v1, { ...v1, permissions: ['storage', 'history'] });
  assert.equal(change.alert, false);
  assert.match(describeChange(change), /^Changed without an update: it can now also read and change your browsing history/);
});

test('a new browser language is not a change', () => {
  const hindi = { ...v1, language: 'hi', warnings: ['example.com पर मौजूद डेटा'], otherWarnings: ['example.com पर मौजूद डेटा'] };
  assert.equal(compareRecords(v1, hindi), null);
  assert.equal(compareRecords(v1, { ...hindi, version: '1.1' }).alert, false);
});

test('only sites that were not covered before count as new', () => {
  const gained = (before, after) => compareRecords(
    record({ hostPermissions: before }), record({ version: '2.0', hostPermissions: after })
  ).gained.can;

  assert.deepEqual(gained(['*://*.a.com/*'], ['https://www.a.com/*']), []);
  assert.deepEqual(gained(['https://a.com/*'], ['*://*.a.com/*']), ['read and change data on a.com']);
  assert.deepEqual(gained(['https://a.com/*'], ['https://a.com/*', 'https://b.com/*']), ['read and change data on b.com']);

  // Checks a warning that names two sites against one that names one of them
  const two = 'Read and change your data on a.com and example.com';
  const before = record({ warnings: [two], otherWarnings: [two] });
  assert.equal(compareRecords(before, { ...v1, version: '2.0' }).alert, false);
  assert.deepEqual(compareRecords(v1, { ...before, version: '2.0' }).gained.warnings, [two]);
});

test('a homepage on another site hints at a new owner, a store page does not', () => {
  const move = (from, to) => compareRecords(
    record({ homepageUrl: from }), record({ version: '2.0', homepageUrl: to })
  );
  assert.equal(describeChange(move('https://www.old.com/a', 'https://new.io/')), 'Updated from 1.0 to 2.0: it may have a new owner, because its homepage moved from old.com to new.io.');
  assert.equal(move('https://www.old.com/a', 'https://new.io/').alert, true);
  assert.equal(move('https://old.com/', 'https://help.old.com/').alert, false);
  assert.equal(move('https://chromewebstore.google.com/detail/a', 'https://new.io/').alert, false);
  assert.equal(move('', 'https://new.io/').alert, false);
});

test('P2 and P3: required permissions are the same as in v1, and notifications are optional', () => {
  const manifest = readJSON('../manifest.json');
  assert.deepEqual(manifest.permissions, ['management', 'storage']);
  assert.equal(manifest.host_permissions, undefined);
  assert.deepEqual(manifest.optional_permissions, ['notifications']);
});
