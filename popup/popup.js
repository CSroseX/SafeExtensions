import { getAllScans, getChanges, markChangesRead } from '../libs/storage.js';
import {
  getChannels, getMutedIds, setBadgeChannel, setDesktopChannel, setMuted, updateBadge
} from '../libs/alerts.js';
import { generateCSV } from '../libs/csv.js';
import { disableAll, getRestorable, restoreAll } from '../libs/disable-all.js';
import { DEFAULT_EMOJI, getGroups, switchGroup } from '../libs/groups.js';
import { getReportedList } from '../libs/reported-list.js';
import { matchesName } from '../libs/search.js';

import { element, renderAlert, renderHistory } from './components/change-list.js';
import { getExtensionCard, renderReport } from './components/extension-card.js';
import { escapeGroups, initGroupsWindow, refreshGroups } from './groups-window.js';

const TOUR_COMPLETED_KEY = 'tourCompleted';
const OFF_NOTICE_KEY = 'offNoticeShown';
const TOUR_STEPS = [
  { selector: '.filter-bar', text: 'See how many extensions you have. Click a button to show only those.' },
  { selector: '.extension-card', text: 'Click an extension to see what it can do. Use its switch to turn it on or off.' },
  { selector: null, text: 'Please note: we do not encourage deleting extensions. Our goal is to make you aware of permissions. For more info, please use the About link.' }
];

let tourState = { active: false, index: 0 };
let tourHighlightEl = null;
let tourHighlightPrev = null;
let tourHighlightContainer = null;
let tourHighlightContainerPrev = null;
let tourCutout = null;

let toastTimeout;
let currentFilter = 'all'; // 'all' | 'active' | 'disabled' | 'all-sites'
let currentSort = 'access'; // 'access' | 'name'
let searchText = '';
let expandedId = null;
let restorable = [];
let allExtensions = [];
let changes = [];
let mutedIds = new Set();
let groups = [];
let selectedGroupId = null; // Shows only this group's extensions
const readIds = new Set(); // Alerts read since the popup opened
let scanState = 'scanning'; // 'scanning' | 'done' | 'failed', for the scan on open
let switching = 0; // Changes to extensions still in progress

document.addEventListener('DOMContentLoaded', async () => {
  attachListeners();
  attachDelegatedActions();

  // Show the saved list first: a scan takes time
  await loadAndDisplay();
  const scanned = await rescan();
  scanState = scanned ? 'done' : 'failed';
  await loadAndDisplay();
  if (!scanned) {
    const saved = allExtensions.length > 0 ? ' Showing the last saved results.' : '';
    showToast(`Couldn't scan.${saved}`, 'error');
  }
  initializeOnboardingTour();
});

// Refresh when background reports extension state changes
chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.action === 'extension-state-changed') {
    loadAndDisplay();
  }
});

// Asks the background to scan again. Returns false if that failed.
async function rescan() {
  try {
    const response = await chrome.runtime.sendMessage({ action: 'rescan' });
    return response?.success === true;
  } catch (error) {
    console.error('Rescan failed:', error);
    return false;
  }
}

async function loadAndDisplay() {
  const loaded = await Promise.all([
    getAllScans(), getRestorable(), getChanges(), getMutedIds(), getGroups()
  ]);
  // These results may be from before the change, which would flip its switch
  // back for a moment. The list is loaded again once the change is done.
  if (switching > 0) return;

  [allExtensions, restorable, changes, mutedIds, groups] = loaded;
  markReadHere(); // They can also be from before the alerts were read
  if (!selectedGroup()) selectedGroupId = null; // It was deleted
  updateAllOffButton();
  updateBell();
  applyFilterAndSort();
  await refreshGroups();
}

// Runs a change to extensions, then shows the result
async function changeExtensions(action) {
  switching++;
  try {
    await action();
    await rescan();
  } finally {
    switching--;
  }
  await loadAndDisplay();
}

function updateAllOffButton() {
  const button = document.getElementById('all-off');
  const othersOn = allExtensions.some(ext => ext.enabled && ext.extensionId !== chrome.runtime.id);
  button.textContent = restorable.length > 0 ? `Restore ${restorable.length}` : 'Turn all off';
  button.title = restorable.length > 0
    ? 'Turn back on what "Turn all off" switched off'
    : 'Turn off every extension except this one. You can undo it.';
  button.disabled = restorable.length === 0 && !othersOn;
}

function markReadHere() {
  changes.forEach((change) => { if (readIds.has(change.id)) change.read = true; });
}

const unreadAlerts = () => changes.filter(change => change.alert && !change.read);

function updateBell() {
  const unread = unreadAlerts().length;
  const count = document.getElementById('alerts-count');
  count.textContent = unread;
  count.hidden = unread === 0;
  document.getElementById('alerts-btn')
    .setAttribute('aria-label', unread > 0 ? `Alerts, ${unread} unread` : 'Alerts');
}

function renderAlerts() {
  const alerts = changes.filter(change => change.alert);
  document.getElementById('alerts-empty').hidden = alerts.length > 0;
  document.getElementById('alerts-list').replaceChildren(
    ...alerts.map(alert => renderAlert(alert, mutedIds.has(alert.extensionId)))
  );
}

async function openAlerts() {
  renderAlerts();
  const { badge, desktop } = await getChannels();
  document.getElementById('channel-badge').checked = badge;
  document.getElementById('channel-desktop').checked = desktop;
  const list = await getReportedList();
  document.getElementById('list-updated').textContent = list ? `updated ${list.updated}` : 'not downloaded yet';

  const modal = document.getElementById('alerts-modal');
  modal.classList.add('show');
  modal.querySelector('[data-close-alerts]').focus();

  // The list keeps its "New" labels until it is opened again
  const read = unreadAlerts();
  if (read.length === 0) return;
  read.forEach(alert => readIds.add(alert.id));
  markReadHere();
  updateBell();
  await markChangesRead(read.map(alert => alert.id));
  await updateBadge();
}

function closeAlerts() {
  const modal = document.getElementById('alerts-modal');
  if (!modal.classList.contains('show')) return;
  modal.classList.remove('show');
  document.getElementById('alerts-btn').focus();
}

async function toggleMute(extensionId, muted) {
  await setMuted(extensionId, muted);
  mutedIds = await getMutedIds();

  // Only the buttons change, so focus and "New" labels stay
  document.querySelectorAll(`.mute-btn[data-extension-id="${extensionId}"]`).forEach((button) => {
    button.dataset.muted = String(muted);
    button.textContent = muted ? 'Unmute alerts' : 'Mute alerts';
    const name = allExtensions.find(ext => ext.extensionId === extensionId)?.name || '';
    button.setAttribute('aria-label', `${button.textContent} for ${name}`);
  });
}

async function changeDesktopChannel(checkbox) {
  try {
    const on = await setDesktopChannel(checkbox.checked);
    if (checkbox.checked && !on) showToast('Permission wasn\'t given, so this stays off.', 'info', 4000);
    checkbox.checked = on;
  } catch (error) {
    console.error('Changing desktop notifications failed:', error);
    checkbox.checked = (await getChannels()).desktop;
    showToast(`Couldn't change it: ${error.message}`, 'error');
  }
}

const selectedGroup = () => groups.find(({ id }) => id === selectedGroupId);
const inGroup = group => allExtensions.filter(ext => group.extensionIds.includes(ext.extensionId));

// Extensions in the selected group that match the search
function searchExtensions() {
  const group = selectedGroup();
  return (group ? inGroup(group) : allExtensions).filter(ext => matchesName(ext.name, searchText));
}

function renderGroupBar() {
  const chips = document.getElementById('group-chips');
  const strip = document.getElementById('group-strip');
  const countOn = group => `${inGroup(group).filter(ext => ext.enabled).length} of ${inGroup(group).length} on`;

  const focusedId = document.activeElement?.id;
  chips.replaceChildren(...groups.map((group) => {
    const chip = element('button', 'group-chip');
    chip.type = 'button';
    chip.id = `group-chip-${group.id}`;
    chip.setAttribute('aria-pressed', String(group.id === selectedGroupId));
    chip.title = `${group.name}: ${countOn(group)}`;
    chip.append(element('span', '', group.emoji || DEFAULT_EMOJI), element('span', 'truncate', group.name));
    chip.addEventListener('click', () => {
      selectedGroupId = group.id === selectedGroupId ? null : group.id;
      applyFilterAndSort();
      document.getElementById('extensions-list').scrollTop = 0;
    });
    return chip;
  }));
  chips.hidden = groups.length === 0;

  const group = selectedGroup();
  strip.hidden = !group;
  if (group) document.getElementById('group-strip-text').textContent = `${group.name}: ${countOn(group)}`;
  if (focusedId?.startsWith('group-chip-')) document.getElementById(focusedId)?.focus({ preventScroll: true });
}

function updateFilterButtons(found) {
  document.querySelectorAll('[data-filter]').forEach((button) => {
    const { filter } = button.dataset;
    button.querySelector('.filter-count').textContent = filterExtensions(found, filter).length;
    button.setAttribute('aria-pressed', String(filter === currentFilter));
  });
}

function filterExtensions(extensions, filter) {
  switch (filter) {
    case 'active':
      return extensions.filter(ext => ext.enabled === true);
    case 'disabled':
      return extensions.filter(ext => ext.enabled !== true);
    case 'all-sites':
      return extensions.filter(ext => ext.allSites);
    case 'all':
    default:
      return extensions;
  }
}

function buildStoreUrl(name, id) {
  if (!id) return null;
  const slug = (name || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  // Fallback to id-only path if name missing
  const base = 'https://chrome.google.com/webstore/detail';
  return slug ? `${base}/${slug}/${id}` : `${base}/${id}`;
}

function sortExtensions(extensions, sortBy) {
  const byName = (a, b) => (a.name || '').localeCompare(b.name || '');
  if (sortBy === 'name') return [...extensions].sort(byName);

  // Reported ones first, then most access
  return [...extensions].sort((a, b) =>
    Number(Boolean(b.reported)) - Number(Boolean(a.reported)) ||
    Number(b.allSites === true) - Number(a.allSites === true) ||
    (b.facts?.length || 0) - (a.facts?.length || 0) ||
    byName(a, b)
  );
}

function applyFilterAndSort() {
  const found = searchExtensions();
  renderGroupBar();
  updateFilterButtons(found);
  renderExtensions(sortExtensions(filterExtensions(found, currentFilter), currentSort));
}

function search(text) {
  searchText = text;
  applyFilterAndSort();
  document.getElementById('extensions-list').scrollTop = 0;
}

// Modal control functions (declared early for event listeners)
window.closeDetailsModal = () => {
  const modal = document.getElementById('details-modal');
  modal.classList.remove('show');
  modal.style.display = 'none';
};

function openDisclaimerModal() {
  const modal = document.getElementById('disclaimer-modal');
  if (modal) {
    modal.classList.add('show');
    modal.style.display = 'flex';
  }
}

function closeDisclaimerModal() {
  const modal = document.getElementById('disclaimer-modal');
  if (modal) {
    modal.classList.remove('show');
    modal.style.display = 'none';
  }
}

function attachListeners() {
  const scanButton = document.getElementById('scan-now');
  scanButton.addEventListener('click', async () => {
    scanButton.disabled = true;
    const scanned = await rescan();
    scanState = scanned ? 'done' : 'failed';
    await loadAndDisplay();
    scanButton.disabled = false;
    if (scanned) showToast('Scan complete', 'success');
    else showToast('Scan failed', 'error');
  });

  document.getElementById('all-off').addEventListener('click', toggleAll);

  initGroupsWindow({ getExtensions: () => allExtensions, onSwitch: toggleGroup, onChange: loadAndDisplay });
  document.getElementById('group-strip-on').addEventListener('click', () => toggleGroup(selectedGroup(), true));
  document.getElementById('group-strip-off').addEventListener('click', () => toggleGroup(selectedGroup(), false));

  document.getElementById('alerts-btn').addEventListener('click', openAlerts);
  document.getElementById('channel-badge').addEventListener('change', event => setBadgeChannel(event.target.checked));
  document.getElementById('channel-desktop').addEventListener('change', event => changeDesktopChannel(event.target));
  document.getElementById('alerts-modal').addEventListener('click', (event) => {
    if (event.target.id === 'alerts-modal' || event.target.closest('[data-close-alerts]')) closeAlerts();
  });

  document
    .getElementById('export-report')
    .addEventListener('click', exportReport);

  document.querySelectorAll('[data-filter]').forEach((button) => {
    button.addEventListener('click', () => {
      currentFilter = button.dataset.filter;
      applyFilterAndSort();
    });
  });

  const searchBox = document.getElementById('search');
  searchBox.addEventListener('input', () => search(searchBox.value));

  const sortSelect = document.getElementById('sort-select');
  sortSelect.value = currentSort;
  sortSelect.addEventListener('change', () => {
    currentSort = sortSelect.value;
    applyFilterAndSort();
  });

  // Escape closes an open window or clears the search, instead of closing the popup
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (!document.querySelector('.modal-overlay.show')) {
      if (event.target !== searchBox || !searchBox.value) return;
      event.preventDefault();
      searchBox.value = '';
      search('');
      return;
    }
    event.preventDefault();
    window.closeDetailsModal();
    closeDisclaimerModal();
    closeAlerts();
    escapeGroups();
  });

  // Close modal buttons
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', window.closeDetailsModal);
  });

  // Click outside modal content closes modal
  const modalOverlay = document.getElementById('details-modal');
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) {
      window.closeDetailsModal();
    }
  });

  // Disclaimer modal handlers
  const disclaimerBtn = document.getElementById('disclaimer-btn');
  if (disclaimerBtn) {
    disclaimerBtn.addEventListener('click', openDisclaimerModal);
  }

  document.querySelectorAll('[data-close-disclaimer]').forEach((btn) => {
    btn.addEventListener('click', closeDisclaimerModal);
  });

  const disclaimerModalOverlay = document.getElementById('disclaimer-modal');
  if (disclaimerModalOverlay) {
    disclaimerModalOverlay.addEventListener('click', (e) => {
      if (e.target === disclaimerModalOverlay) {
        closeDisclaimerModal();
      }
    });
  }
}

function attachDelegatedActions() {
  // Handle button clicks (expand, uninstall, view details)
  document.addEventListener('click', async (event) => {
    const target = event.target.closest('button');
    if (!target) return;

    const extensionId = target.dataset.extensionId;
    if (!extensionId) return;

    if (target.classList.contains('ext-expand')) {
      // One open at a time keeps the list short
      expandedId = expandedId === extensionId ? null : extensionId;
      applyFilterAndSort();
      return;
    }

    if (target.classList.contains('mute-btn')) {
      await toggleMute(extensionId, target.dataset.muted !== 'true');
      return;
    }

    if (target.classList.contains('uninstall-btn')) {
      await window.uninstallExtension(extensionId);
      return;
    }

    if (target.classList.contains('view-details-btn')) {
      await window.viewDetails(extensionId);
    }
  });

  // Handle toggle switch changes
  document.addEventListener('change', async (event) => {
    const target = event.target;
    if (!target.classList.contains('toggle-disable-btn')) return;

    const extensionId = target.dataset.extensionId;
    if (!extensionId) return;

    await setExtensionEnabled(extensionId, target.checked);
  });
}

function getEmptyMessage() {
  // SafeExtensions lists itself, so an empty list means no scan is saved yet
  if (allExtensions.length === 0) {
    return scanState === 'failed' ? 'Couldn\'t scan. Click Scan to try again.' : 'Scanning…';
  }
  const group = selectedGroup();
  if (searchText.trim()) {
    if (searchExtensions().length > 0) return 'No match in this list. Try All.';
    return `No extensions ${group ? `in ${group.name} ` : ''}match "${searchText.trim()}"`;
  }
  if (group && currentFilter === 'all') return 'No extensions left in this group';
  const messages = {
    active: 'No extensions are on',
    disabled: 'No extensions are off',
    'all-sites': 'No extensions can access all sites'
  };
  return messages[currentFilter];
}

function renderExtensions(results) {
  const container = document.getElementById('extensions-list');
  const emptyState = document.getElementById('empty-state');

  container.style.display = results.length > 0 ? 'block' : 'none';
  emptyState.style.display = results.length > 0 ? 'none' : 'flex';

  if (results.length === 0) {
    emptyState.textContent = getEmptyMessage();
  }

  // Rendering replaces every row, so keep the user's place
  const focusedId = document.activeElement?.id;
  const { scrollTop } = container;
  container.replaceChildren(...results.map(ext =>
    getExtensionCard(ext, {
      expanded: ext.extensionId === expandedId,
      changes: changes.filter(change => change.extensionId === ext.extensionId),
      muted: mutedIds.has(ext.extensionId)
    })
  ));
  container.scrollTop = scrollTop;
  if (focusedId) document.getElementById(focusedId)?.focus({ preventScroll: true });
}

async function exportReport() {
  const results = await getAllScans();
  if (!results || results.length === 0) {
    showToast('No extensions to export', 'info');
    return;
  }

  const csv = generateCSV(results);

  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `safeextensions-report-${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);

  showToast('✅ Report exported', 'success');
}

function showToast(message, variant = 'info', duration = 2400) {
  const toast = document.getElementById('toast');
  if (!toast) return;

  toast.textContent = message;
  // Reset variant classes
  toast.classList.remove('success', 'error', 'info');
  // Apply variant class
  if (variant === 'success') {
    toast.classList.add('success');
  } else if (variant === 'error') {
    toast.classList.add('error');
  } else {
    toast.classList.add('info');
  }

  toast.classList.add('show');

  if (toastTimeout) {
    clearTimeout(toastTimeout);
  }

  toastTimeout = setTimeout(() => {
    toast.classList.remove('show');
  }, duration);
}

function createElement(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function createModalSection(titleText) {
  const section = createElement('div', 'modal-section');
  section.appendChild(createElement('div', 'modal-section-title', titleText));
  return section;
}


function createFactsSection(ext) {
  const section = createModalSection('What it can do');

  // Records saved by v1 have no facts until the next scan
  if (!ext.facts) {
    section.appendChild(createElement('p', 'text-sm text-slate-600', 'Not checked yet. Click Scan.'));
    return section;
  }
  if (ext.facts.length === 0) {
    section.appendChild(createElement('p', 'text-sm text-slate-600', 'No special access'));
    return section;
  }

  const list = createElement('div', 'space-y-2');
  ext.facts.forEach((fact) => {
    const row = createElement('div', 'fact-row');
    row.appendChild(createElement('p', 'text-sm font-medium text-slate-800', fact.text));
    if (fact.detail) {
      row.appendChild(createElement('p', 'text-xs text-slate-600 mt-0.5', fact.detail));
    }
    list.appendChild(row);
  });
  section.appendChild(list);
  return section;
}

/* ---------- Global Actions ---------- */

window.viewDetails = async (extensionId) => {
  const scans = await getAllScans();
  const ext = scans.find(s => s.extensionId === extensionId);
  if (!ext) return;

  const safeStoreUrl = buildStoreUrl(ext.name, ext.extensionId);

  const modalTitle = document.getElementById('modal-title');
  const modalContent = document.getElementById('modal-content');
  modalTitle.textContent = ext.name || '';
  modalContent.replaceChildren();

  const root = createElement('div', 'space-y-4');

  if (ext.reported) root.appendChild(renderReport(ext));
  root.appendChild(createFactsSection(ext));

  if (ext.warnings?.length > 0) {
    const warningSection = createModalSection('Chrome\'s own warnings');
    ext.warnings.forEach((warning) => {
      warningSection.appendChild(createElement('p', 'text-sm text-slate-600', warning));
    });
    root.appendChild(warningSection);
  }

  const history = changes.filter(change => change.extensionId === extensionId);
  if (history.length > 0) {
    const historySection = createModalSection('What changed');
    historySection.appendChild(renderHistory(history));
    root.appendChild(historySection);
  }

  const versionSection = createModalSection('Version');
  versionSection.appendChild(createElement('p', 'text-sm text-slate-700', ext.version || ''));
  root.appendChild(versionSection);

  if (safeStoreUrl) {
    const storeSection = createModalSection('Store Page');
    const link = createElement('a', 'text-sm text-blue-600 hover:text-blue-700', 'Open on Chrome Web Store →');
    link.href = safeStoreUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    storeSection.appendChild(link);
    storeSection.appendChild(createElement('p', 'text-xs text-slate-500 mt-1', 'Store data is informational only.'));
    root.appendChild(storeSection);
  }

  if (ext.permissions && ext.permissions.length > 0) {
    const permSection = createModalSection(`Permissions (${ext.permissions.length})`);
    const list = createElement('div', 'space-y-1 max-h-32 overflow-y-auto');
    ext.permissions.forEach((permission) => {
      const row = createElement('div', 'flex items-center gap-2 text-sm text-slate-600');
      row.appendChild(createElement('span', 'text-blue-500', '•'));
      row.appendChild(createElement('span', '', permission));
      list.appendChild(row);
    });
    permSection.appendChild(list);
    root.appendChild(permSection);
  }

  if (ext.hostPermissions && ext.hostPermissions.length > 0) {
    const hostSection = createModalSection(`Host Permissions (${ext.hostPermissions.length})`);

    const hostList = createElement('div', 'space-y-1 max-h-32 overflow-y-auto');
    ext.hostPermissions.forEach((hostPermission) => {
      const row = createElement('div', 'flex items-center gap-2 text-sm text-slate-600');
      row.appendChild(createElement('span', 'text-blue-500', '•'));
      row.appendChild(createElement('span', '', hostPermission));
      hostList.appendChild(row);
    });

    hostSection.appendChild(hostList);
    root.appendChild(hostSection);
  }

  modalContent.appendChild(root);

  document.getElementById('details-modal').classList.add('show');
  document.getElementById('details-modal').style.display = 'flex';
};

/* ---------- Global Actions ---------- */

// Chrome labels extensions we switch off as "disabled by another extension", and
// the API has no way to avoid it. Returns an explanation the first time only.
async function takeOffNotice() {
  const stored = await chrome.storage.local.get({ [OFF_NOTICE_KEY]: false });
  if (stored[OFF_NOTICE_KEY]) return '';

  await chrome.storage.local.set({ [OFF_NOTICE_KEY]: true });
  return ' Chrome will say "disabled by another extension". That\'s us.';
}

const countExtensions = n => `${n} extension${n === 1 ? '' : 's'}`;
const names = extensions => extensions.map(ext => ext.name).join(', ');

async function toggleAll() {
  const button = document.getElementById('all-off');
  button.disabled = true;

  await changeExtensions(async () => {
    const restoring = restorable.length > 0;
    const result = restoring ? await restoreAll() : await disableAll();
    await showSwitchResult(result, restoring ? 'back on' : 'off');
  });
}

async function toggleGroup(group, enabled) {
  if (switching > 0) return; // For example a double click

  await changeExtensions(async () => {
    await showSwitchResult(await switchGroup(group, enabled), enabled ? 'on' : 'off', `${group.name}: `);
  });
}

async function showSwitchResult({ changed, failed, locked = [] }, state, prefix = '') {
  let message = `${prefix}${countExtensions(changed)} turned ${state}.`;
  if (locked.length > 0) message += ` Locked by your administrator: ${names(locked)}.`;
  if (failed.length > 0) message += ` Couldn't change: ${names(failed)}.`;
  if (state === 'off' && changed > 0) message += await takeOffNotice();
  showToast(message, failed.length > 0 ? 'error' : 'info', 5000);
}

// Never use confirm() or alert() here: Chrome draws them inside the popup,
// where they don't fit and block every click.
async function setExtensionEnabled(extensionId, enabled) {
  // The list can be redrawn before the change is saved, so remember it here.
  // If Chrome refuses, loading the list again puts the switch back.
  const extension = allExtensions.find(ext => ext.extensionId === extensionId);
  if (extension) extension.enabled = enabled;

  await changeExtensions(async () => {
    try {
      await chrome.management.setEnabled(extensionId, enabled);
      const notice = enabled ? '' : await takeOffNotice();
      if (notice) showToast(`${extension?.name || 'This extension'} is off.${notice}`, 'info', 7000);
    } catch (error) {
      console.error('Switching failed:', error);
      showToast(`Couldn't turn it ${enabled ? 'on' : 'off'}: ${error.message}`, 'error');
    }
  });
}

// Chrome shows its own confirmation
window.uninstallExtension = async (extensionId) => {
  try {
    await chrome.management.uninstall(extensionId, { showConfirmDialog: true });
  } catch (_error) {
    return; // The user cancelled
  }

  await rescan();
  await loadAndDisplay();
  showToast('Extension uninstalled', 'success');
};

/* ---------- Onboarding Tour ---------- */

async function initializeOnboardingTour() {
  const overlay = document.getElementById('tour-overlay');
  const popover = document.getElementById('tour-popover');
  tourCutout = document.getElementById('tour-cutout');
  if (!overlay || !popover) {
    return;
  }

  bindTourControls();

  try {
    const stored = await chrome.storage.local.get({ [TOUR_COMPLETED_KEY]: false });
    const done = stored?.[TOUR_COMPLETED_KEY] === true;
    if (done) return;
    startTour();
  } catch (err) {
    console.error('Tour init failed', err);
  }
}

function bindTourControls() {
  const nextBtn = document.getElementById('tour-next');
  const prevBtn = document.getElementById('tour-prev');
  const skipBtn = document.getElementById('tour-skip');

  if (nextBtn) nextBtn.addEventListener('click', () => advanceTour(1));
  if (prevBtn) prevBtn.addEventListener('click', () => advanceTour(-1));
  if (skipBtn) skipBtn.addEventListener('click', () => endTour({ markComplete: true }));
}

function startTour() {
  const overlay = document.getElementById('tour-overlay');
  const popover = document.getElementById('tour-popover');
  if (!overlay || !popover) return;

  tourState = { active: true, index: 0 };
  overlay.classList.remove('hidden');
  renderTourStep();
}

function endTour({ markComplete } = { markComplete: true }) {
  const overlay = document.getElementById('tour-overlay');
  if (overlay) {
    overlay.classList.add('hidden');
  }

  tourState.active = false;

  clearTourHighlight();

  if (markComplete) {
    chrome.storage.local
      .set({ [TOUR_COMPLETED_KEY]: true })
      .catch((err) => console.error('Tour completion save failed', err));
  }
}

function advanceTour(delta) {
  if (!tourState.active) return;

  const nextIndex = tourState.index + delta;

  if (nextIndex < 0) return;
  if (nextIndex >= TOUR_STEPS.length) {
    endTour({ markComplete: true });
    return;
  }

  tourState.index = nextIndex;
  renderTourStep();
}

function renderTourStep() {
  const popover = document.getElementById('tour-popover');
  const overlay = document.getElementById('tour-overlay');
  const textEl = document.getElementById('tour-step-text');

  if (!popover || !overlay || !textEl) return;

  const step = TOUR_STEPS[tourState.index];
  textEl.textContent = step?.text || '';

  const target = step?.selector ? document.querySelector(step.selector) : null;
  applyTourHighlight(target);
  updateCutout(target);
  positionTourPopover(target, popover, overlay);
  updateTourButtons();
}

function positionTourPopover(target, popover, overlay) {
  const padding = 12;
  popover.style.transform = '';

  if (target) {
    const rect = target.getBoundingClientRect();
    const overlayWidth = overlay.clientWidth || window.innerWidth;
    const left = Math.max(padding, Math.min(rect.left, overlayWidth - popover.offsetWidth - padding));
    const top = Math.max(padding, rect.bottom + 8);

    popover.style.left = `${left}px`;
    popover.style.top = `${top}px`;
    return;
  }

  popover.style.left = '50%';
  popover.style.top = '50%';
  popover.style.transform = 'translate(-50%, -50%)';
}

function applyTourHighlight(target) {
  clearTourHighlight();

  if (!target) return;

  tourHighlightEl = target;
  tourHighlightPrev = {
    zIndex: target.style.zIndex,
    position: target.style.position,
    filter: target.style.filter
  };

  if (!target.style.position || target.style.position === 'static') {
    target.style.position = 'relative';
  }
  target.style.zIndex = '13000';
  target.style.filter = 'none';

  const container = findStackingContext(target.parentElement);
  if (container) {
    tourHighlightContainer = container;
    tourHighlightContainerPrev = {
      zIndex: container.style.zIndex,
      position: container.style.position
    };

    if (!container.style.position || container.style.position === 'static') {
      container.style.position = 'relative';
    }
    container.style.zIndex = '12500';
  }

  tourHighlightEl.classList.add('tour-highlight');
}

function clearTourHighlight() {
  if (!tourHighlightEl) return;

  tourHighlightEl.classList.remove('tour-highlight');

  if (tourHighlightPrev) {
    tourHighlightEl.style.zIndex = tourHighlightPrev.zIndex || '';
    tourHighlightEl.style.position = tourHighlightPrev.position || '';
    tourHighlightEl.style.filter = tourHighlightPrev.filter || '';
  }

  if (tourHighlightContainer) {
    if (tourHighlightContainerPrev) {
      tourHighlightContainer.style.zIndex = tourHighlightContainerPrev.zIndex || '';
      tourHighlightContainer.style.position = tourHighlightContainerPrev.position || '';
    }
    tourHighlightContainer = null;
    tourHighlightContainerPrev = null;
  }

  tourHighlightEl = null;
  tourHighlightPrev = null;

  updateCutout(null);
}

function findStackingContext(el) {
  let node = el;
  while (node && node !== document.body) {
    const style = getComputedStyle(node);
    const positionCreates = ['relative', 'absolute', 'fixed', 'sticky'].includes(style.position);
    const zSet = style.zIndex !== 'auto';
    const transformSet = style.transform !== 'none' || style.filter !== 'none' || style.perspective !== 'none';
    if (positionCreates && zSet) return node;
    if (transformSet) return node;
    node = node.parentElement;
  }
  return null;
}

function updateCutout(target) {
  if (!tourCutout) return;
  const backdrop = document.getElementById('tour-backdrop');

  if (!target) {
    tourCutout.classList.add('hidden');
    tourCutout.style.width = '';
    tourCutout.style.height = '';
    tourCutout.style.left = '';
    tourCutout.style.top = '';
    if (backdrop) backdrop.classList.remove('no-blur');
    return;
  }

  const rect = target.getBoundingClientRect();
  const pad = 6;

  tourCutout.classList.remove('hidden');
  tourCutout.style.width = `${Math.max(0, rect.width + pad * 2)}px`;
  tourCutout.style.height = `${Math.max(0, rect.height + pad * 2)}px`;
  tourCutout.style.left = `${rect.left - pad}px`;
  tourCutout.style.top = `${rect.top - pad}px`;

  if (backdrop) {
    if (target.id === 'scan-now') {
      backdrop.classList.add('no-blur');
    } else {
      backdrop.classList.remove('no-blur');
    }
  }
}

function updateTourButtons() {
  const prevBtn = document.getElementById('tour-prev');
  const nextBtn = document.getElementById('tour-next');

  if (!prevBtn || !nextBtn) return;

  prevBtn.disabled = tourState.index === 0;
  const isLast = tourState.index === TOUR_STEPS.length - 1;
  nextBtn.textContent = isLast ? 'Done' : 'Next';
}

