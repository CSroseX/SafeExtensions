import { describeAccess } from './access-facts.js';
import { compareRecords, compareReport } from './changes.js';
import { announce, getMutedIds, setMuted } from '../libs/alerts.js';
import { getAllSitesWarning, getWarnings } from '../libs/chrome-api.js';
import { findReport, getReportedList } from '../libs/reported-list.js';
import { loadTrackerDB } from '../libs/tracker-db.js';
import { saveScan, getAllScans, deleteScan } from '../libs/storage.js';

let lastScan = Promise.resolve();

// One scan at a time. Chrome sends several events for one update, and the popup
// asks for scans too: two at once would both record the same change.
export function scanExtensions() {
  const scan = lastScan.then(runScan);
  lastScan = scan.catch(() => {});
  return scan;
}

async function runScan() {
  const installed = await chrome.management.getAll();
  const extensions = installed.filter(e => e.type === 'extension');
  const active = extensions.filter(e => e.enabled).length;
  const [saved, muted, allSitesWarning, trackerDomains, reportedList] = await Promise.all([
    getAllScans(), getMutedIds(), getAllSitesWarning(), loadTrackerDB(), getReportedList()
  ]);

  // Remove records of uninstalled extensions
  const currentIds = new Set(extensions.map(e => e.id));
  const stale = saved.filter(scan => !currentIds.has(scan.extensionId));
  await Promise.all(stale.flatMap(({ extensionId }) => [deleteScan(extensionId), setMuted(extensionId, false)]));

  const previous = new Map(saved.map(scan => [scan.extensionId, scan]));
  const alerts = [];

  const results = await Promise.allSettled(extensions.map(async (ext) => {
    const { warnings, unexplainedWarnings } = await getWarnings(ext);
    const { allSites, facts } = describeAccess(ext, {
      warnings,
      unexplainedWarnings,
      allSitesWarning,
      trackerDomains
    });

    const before = previous.get(ext.id);
    const record = {
      extensionId: ext.id,
      name: ext.name,
      version: ext.version,
      enabled: ext.enabled,
      disabledReason: ext.disabledReason ?? null,
      permissions: ext.permissions || [],
      hostPermissions: ext.hostPermissions || [],
      homepageUrl: ext.homepageUrl || '',
      installType: ext.installType,
      warnings,
      otherWarnings: unexplainedWarnings.filter(warning => warning !== allSitesWarning),
      language: chrome.i18n.getUILanguage(),
      allSites,
      facts,
      // Without a list, keep what was known
      reported: reportedList ? findReport(reportedList, ext.id) : before?.reported ?? null,
      scannedAt: Date.now()
    };

    const changes = [compareRecords(before, record), compareReport(before, record)].filter(Boolean);
    if (muted.has(ext.id)) changes.forEach((change) => { change.alert = false; });
    await saveScan(record, changes);
    alerts.push(...changes.filter(change => change.alert));
  }));

  // Tell the user about saved changes even if another extension failed:
  // the next scan won't find them again.
  await announce(alerts).catch(error => console.error('Showing alerts failed:', error));

  const failure = results.find(result => result.status === 'rejected');
  if (failure) throw failure.reason;

  return {
    total: extensions.length,
    active,
    disabled: extensions.length - active,
    deleted: stale.length
  };
}
