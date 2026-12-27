const MAX_NAMES = 3;

// "a, b, c and 2 more"
export function listNames(names) {
  const shown = names.slice(0, MAX_NAMES).join(', ');
  const hidden = names.length - MAX_NAMES;
  return hidden > 0 ? `${shown} and ${hidden} more` : shown;
}

export function joinWithAnd(items) {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')}, and ${items.at(-1)}`;
}

const quoteAll = warnings => joinWithAnd(warnings.map(warning => `"${warning}"`));

// One sentence for an entry made by compareRecords
export function describeChange(change) {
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
