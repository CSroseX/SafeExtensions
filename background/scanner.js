import { describeAccess } from './access-facts.js';
import { getAllSitesWarning, getWarnings } from '../libs/chrome-api.js';
import { loadTrackerDB } from '../libs/tracker-db.js';
import { saveScan, getAllScans, deleteScan } from '../libs/storage.js';

export async function scanExtensions() {
  const installed = await chrome.management.getAll();
  const extensions = installed.filter(e => e.type === 'extension');
  const active = extensions.filter(e => e.enabled).length;

  // Remove records of uninstalled extensions
  const currentIds = new Set(extensions.map(e => e.id));
  const stale = (await getAllScans()).filter(scan => !currentIds.has(scan.extensionId));
  await Promise.all(stale.map(scan => deleteScan(scan.extensionId)));

  const [allSitesWarning, trackerDomains] = await Promise.all([getAllSitesWarning(), loadTrackerDB()]);

  await Promise.all(extensions.map(async (ext) => {
    const { warnings, unexplainedWarnings } = await getWarnings(ext);
    const { allSites, facts } = describeAccess(ext, {
      warnings,
      unexplainedWarnings,
      allSitesWarning,
      trackerDomains
    });

    await saveScan({
      extensionId: ext.id,
      name: ext.name,
      version: ext.version,
      enabled: ext.enabled,
      permissions: ext.permissions || [],
      hostPermissions: ext.hostPermissions || [],
      installType: ext.installType,
      warnings,
      allSites,
      facts,
      scannedAt: Date.now()
    });
  }));

  return {
    total: extensions.length,
    active,
    disabled: extensions.length - active,
    deleted: stale.length
  };
}
