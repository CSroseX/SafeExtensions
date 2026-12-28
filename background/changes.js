import { MINOR_PERMISSIONS, PERMISSION_FACTS, STORE_PAGE_HOSTS } from './constants.js';
import { isWithinDomain, parsePatternHost } from '../libs/domains.js';
import { listNames } from '../libs/text.js';

const canDo = text => text.replace(/^Can /, '');

const patternHosts = record => record.hostPermissions.map(parsePatternHost).filter(Boolean);

// Chrome translates its warnings, but not the site names inside them
const namedSites = warning => warning.toLowerCase().match(/[a-z0-9-]+(\.[a-z0-9-]+)+/g) || [];

const allNamedSites = record => [...new Set([
  ...patternHosts(record).map(pattern => pattern.host),
  ...record.warnings.flatMap(namedSites)
])];

function covers(pattern, other) {
  if (pattern.includesSubdomains) return isWithinDomain(other.host, pattern.host);
  return pattern.host === other.host && !other.includesSubdomains;
}

function newSites(before, after) {
  if (before.allSites) return [];
  if (after.allSites) {
    const sites = allNamedSites(before);
    return [`read and change data on all sites${sites.length > 0 ? ` (before: ${listNames(sites)})` : ''}`];
  }

  const known = [
    ...patternHosts(before),
    ...before.warnings.flatMap(namedSites).map(host => ({ host, includesSubdomains: false }))
  ];
  const added = patternHosts(after)
    .filter(site => !known.some(pattern => covers(pattern, site)))
    .map(site => site.host);
  return added.length > 0 ? [`read and change data on ${listNames([...new Set(added)])}`] : [];
}

function newPermissions(before, after) {
  const described = [
    ...Object.entries(PERMISSION_FACTS).map(([permission, { text }]) => [permission, text]),
    ...Object.entries(MINOR_PERMISSIONS)
  ];
  // Several permissions can mean the same thing, such as "tabs" and "webNavigation"
  const textsFor = ({ permissions }) => new Set(
    described.filter(([permission]) => permissions.includes(permission)).map(([, text]) => text)
  );
  const had = textsFor(before);
  return [...textsFor(after)].filter(text => !had.has(text)).map(canDo);
}

// Warnings we have no words of our own for, such as access through content scripts
function newWarnings(before, after) {
  // In another language every warning looks new
  if (before.language !== after.language) return [];

  const sites = allNamedSites(before);
  return after.otherWarnings.filter((warning) => {
    if (before.warnings.includes(warning)) return false;
    // Losing one of several sites also changes the wording
    const named = namedSites(warning);
    return named.length === 0 ||
      !(before.allSites || named.every(host => sites.includes(host)));
  });
}

const accessGained = (before, after) => ({
  can: [...newSites(before, after), ...newPermissions(before, after)],
  warnings: newWarnings(before, after)
});

function parseSite(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch (_error) {
    return null; // Many extensions have no homepage
  }
}

// Extensions without their own homepage get their store page, so moving to or
// from a store page says nothing about the owner.
function movedHomepage(before, after) {
  const from = parseSite(before.homepageUrl);
  const to = parseSite(after.homepageUrl);
  if (!from || !to || STORE_PAGE_HOSTS.includes(from) || STORE_PAGE_HOSTS.includes(to)) return null;
  return isWithinDomain(from, to) || isWithinDomain(to, from) ? null : { from, to };
}

/**
 * Finds out whether an extension was put on or taken off the list of reported
 * extensions. A listed extension alerts even when it is scanned for the first time.
 */
export function compareReport(before, after) {
  const had = before?.reported ?? null;
  if (Boolean(had) === Boolean(after.reported)) return null;

  return {
    extensionId: after.extensionId,
    name: after.name,
    at: after.scannedAt,
    installedVersion: after.version,
    reported: after.reported,
    alert: after.reported !== null
  };
}

/**
 * Compares two saved records of one extension.
 *
 * Returns null if nothing worth recording changed, or if the earlier record is
 * missing or was saved by a version that stored less. `alert` is true only for
 * updates: without one, the user changed the access in Chrome.
 */
export function compareRecords(before, after) {
  if (before?.homepageUrl === undefined) return null;

  const updated = before.version !== after.version;
  const gained = accessGained(before, after);
  const lost = accessGained(after, before);
  const homepage = movedHomepage(before, after);
  const renamedFrom = before.name === after.name ? null : before.name;

  const hasGained = gained.can.length > 0 || gained.warnings.length > 0;
  const hasLost = lost.can.length > 0 || lost.warnings.length > 0;
  if (!updated && !hasGained && !hasLost && !homepage && !renamedFrom) return null;

  return {
    extensionId: after.extensionId,
    name: after.name,
    at: after.scannedAt,
    fromVersion: before.version,
    toVersion: after.version,
    gained,
    lost,
    homepage,
    renamedFrom,
    switchedOff: updated && before.enabled && after.disabledReason === 'permissions_increase',
    alert: updated && (hasGained || homepage !== null)
  };
}
