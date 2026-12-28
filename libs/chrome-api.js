import { PERMISSION_FACTS, MINOR_PERMISSIONS } from '../background/constants.js';

// Returns the warnings Chrome would show for these permissions, or null if it rejects them
async function warningsFor(permissions, hostPermissions) {
  try {
    return await chrome.management.getPermissionWarningsByManifest(JSON.stringify({
      manifest_version: 3,
      name: 'Permission check',
      version: '1.0',
      permissions,
      host_permissions: hostPermissions
    }));
  } catch (error) {
    console.error('Permission check failed:', error);
    return null;
  }
}

// Returns Chrome's "all sites" warning in the browser's language
export async function getAllSitesWarning() {
  const warnings = await warningsFor([], ['<all_urls>']);
  return warnings?.[0] ?? null;
}

// Returns an extension's Chrome warnings, and those its known permissions don't explain
export async function getWarnings(ext) {
  const warnings = await chrome.management.getPermissionWarningsById(ext.id);
  const known = (ext.permissions || []).filter(permission =>
    permission in PERMISSION_FACTS || permission in MINOR_PERMISSIONS
  );
  const explained = await warningsFor(known, ext.hostPermissions || []) || [];

  return {
    warnings,
    unexplainedWarnings: warnings.filter(warning => !explained.includes(warning))
  };
}
