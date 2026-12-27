import { PERMISSION_FACTS, MINOR_PERMISSIONS } from '../background/constants.js';

// Asks Chrome which warnings it would show for these permissions.
// Returns null if Chrome rejects them.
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

// Chrome's warnings are translated, so never compare them with English text.
// Ask Chrome for the current wording of its "all sites" warning instead.
export async function getAllSitesWarning() {
  const warnings = await warningsFor([], ['<all_urls>']);
  return warnings?.[0] ?? null;
}

// Chrome doesn't tell extensions about content script access directly, but its
// warnings include it. Warnings that the known permissions and host permissions
// don't explain must come from content scripts or a permission we don't describe.
export async function getWarnings(ext) {
  const warnings = await chrome.management.getPermissionWarningsById(ext.id);
  const known = (ext.permissions || []).filter(permission =>
    permission in PERMISSION_FACTS || MINOR_PERMISSIONS.includes(permission)
  );
  const explained = await warningsFor(known, ext.hostPermissions || []) || [];

  return {
    warnings,
    unexplainedWarnings: warnings.filter(warning => !explained.includes(warning))
  };
}
