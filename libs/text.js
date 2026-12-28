const MAX_NAMES = 3;

// Returns a short list such as "a, b, c and 2 more"
export function listNames(names) {
  const shown = names.slice(0, MAX_NAMES).join(', ');
  const hidden = names.length - MAX_NAMES;
  return hidden > 0 ? `${shown} and ${hidden} more` : shown;
}

// Returns a full list such as "a, b, and c"
function joinWithAnd(items) {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')}, and ${items.at(-1)}`;
}

const quoteAll = warnings => joinWithAnd(warnings.map(warning => `"${warning}"`));

// Returns the sentences for a reported extension
export function describeReport({ reason, version }, installedVersion) {
  const what = version && version !== installedVersion
    ? `Version ${version} was reported as ${reason}. You have ${installedVersion}.`
    : `This extension was reported as ${reason}.`;
  return `${what} We haven't checked it ourselves, so read the report before you decide.`;
}

// Returns the sentences for a change made by compareRecords or compareReport
export function describeChange(change) {
  if (change.reported) return describeReport(change.reported, change.installedVersion);
  if (change.reported === null) return 'No longer on the list of reported extensions.';

  const { fromVersion, toVersion, gained, lost, homepage, renamedFrom, switchedOff } = change;
  const parts = [];

  if (gained.can.length > 0) parts.push(`can now also ${joinWithAnd(gained.can)}`);
  if (gained.warnings.length > 0) parts.push(`has a new Chrome warning: ${quoteAll(gained.warnings)}`);
  if (homepage) parts.push(`may have a new owner, because its homepage moved from ${homepage.from} to ${homepage.to}`);
  if (lost.can.length > 0) parts.push(`can no longer ${joinWithAnd(lost.can)}`);
  if (lost.warnings.length > 0) parts.push(`no longer has the Chrome warning ${quoteAll(lost.warnings)}`);
  if (renamedFrom) parts.push(`has a new name (before: ${renamedFrom})`);

  const updated = fromVersion !== toVersion;
  const start = updated ? `Updated from ${fromVersion} to ${toVersion}` : 'Changed without an update';
  const text = parts.length > 0 ? `${start}: it ${parts.join('; it ')}.` : `${start}.`;
  return switchedOff ? `${text} Chrome switched it off until you approve.` : text;
}
