// Names come from other extensions. Quotes would break the row, and a leading
// = + - or @ would run as a formula when opened in a spreadsheet.
function csvCell(value) {
  const text = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function generateCSV(scans) {
  const rows = scans.map(scan => [
    scan.name,
    scan.version,
    scan.enabled ? 'On' : 'Off',
    scan.allSites ? 'Yes' : 'No',
    (scan.facts || []).map(fact => fact.text).join('; ')
  ]);

  return [
    ['Extension Name', 'Version', 'Status', 'Can access all sites', 'What it can do'],
    ...rows
  ].map(row => row.map(csvCell).join(',')).join('\n');
}
