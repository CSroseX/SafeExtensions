import {
  ALL_SITES_PATTERNS,
  PERMISSION_FACTS,
  ACCOUNT_SITES,
  STORE_UPDATE_HOSTS
} from './constants.js';
import { isWithinDomain, parsePatternHost } from '../libs/domains.js';

const MAX_NAMES = 3;

function listNames(names) {
  const shown = names.slice(0, MAX_NAMES).join(', ');
  const hidden = names.length - MAX_NAMES;
  return hidden > 0 ? `${shown} and ${hidden} more` : shown;
}

function siteFacts(hosts, trackerDomains) {
  if (hosts.length === 0) return [];

  const names = [...new Set(hosts.map(h => h.host))];
  const facts = [{
    id: 'some-sites',
    text: `Can read and change data on ${listNames(names)}`
  }];

  // "*.google.com" also covers accounts.google.com
  const accountSites = ACCOUNT_SITES.filter(site => hosts.some(h =>
    isWithinDomain(h.host, site) || (h.includesSubdomains && isWithinDomain(site, h.host))
  ));
  if (accountSites.length > 0) {
    facts.push({
      id: 'account-sites',
      text: `Can access sites where you may have an account: ${listNames(accountSites)}`
    });
  }

  const trackers = names.filter(name => trackerDomains.some(domain => isWithinDomain(name, domain)));
  if (trackers.length > 0) {
    facts.push({
      id: 'trackers',
      text: `Can access tracking or analytics services: ${listNames(trackers)}`
    });
  }

  return facts;
}

function permissionFacts(permissions) {
  const facts = [];
  for (const [permission, { text, detail }] of Object.entries(PERMISSION_FACTS)) {
    // Several permissions can lead to the same fact
    if (permissions.includes(permission) && !facts.some(fact => fact.text === text)) {
      facts.push({ id: permission, text, detail });
    }
  }
  return facts;
}

function updateFacts(updateUrl) {
  // Unpacked extensions usually have none
  if (!updateUrl) return [];

  const { hostname, protocol } = new URL(updateUrl);
  const facts = [];

  if (!STORE_UPDATE_HOSTS.includes(hostname)) {
    facts.push({
      id: 'update-source',
      text: `Gets updates from ${hostname}, not from an extension store`,
      detail: 'Companies often do this for their own extensions. Store reviews don\'t cover these updates.'
    });
  }
  if (protocol === 'http:') {
    facts.push({
      id: 'update-http',
      text: 'Checks for updates over an unencrypted connection'
    });
  }

  return facts;
}

/**
 * Describes what an extension can do. Facts only: no score and no verdict.
 *
 * @param ext ExtensionInfo from chrome.management
 * @param context.unexplainedWarnings Chrome warnings that its permissions don't account for
 * @param context.allSitesWarning Chrome's "all sites" warning, in the browser's language
 * @param context.trackerDomains domains from data/tracker-domains.json
 */
export function describeAccess(ext, context = {}) {
  const {
    warnings = [],
    unexplainedWarnings = [],
    allSitesWarning = null,
    trackerDomains = []
  } = context;
  const hostPermissions = ext.hostPermissions || [];

  const allSites = hostPermissions.some(pattern => ALL_SITES_PATTERNS.includes(pattern)) ||
    (allSitesWarning !== null && warnings.includes(allSitesWarning));

  const facts = [];
  if (allSites) {
    facts.push({
      id: 'all-sites',
      text: 'Can read and change data on all sites',
      detail: 'Many extensions need this to work, such as ad blockers and password managers.'
    });
  } else {
    facts.push(...siteFacts(hostPermissions.map(parsePatternHost).filter(Boolean), trackerDomains));
  }

  for (const warning of unexplainedWarnings) {
    if (warning === allSitesWarning) continue;
    facts.push({ id: 'chrome-warning', text: `Chrome says: "${warning}"` });
  }

  facts.push(...permissionFacts(ext.permissions || []));
  facts.push(...updateFacts(ext.updateUrl));

  return { allSites, facts };
}
