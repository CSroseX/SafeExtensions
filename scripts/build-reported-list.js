// Builds the list of reported extensions: node scripts/build-reported-list.js <output file>
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const SOURCE = 'https://raw.githubusercontent.com/toborrm9/malicious_extension_sentry/main/malicious_extensions_detailed.csv';
// The reasons to keep, as written in the source and in our list
const REASONS = { Malware: 'malware', Spyware: 'spyware' };
const MIN_ENTRIES = 500;
const RETRY_AFTER_SECONDS = [10, 60, 300];

// Returns one object per row, and handles quoted cells
export function parseCSV(text) {
  const rows = [[]];
  for (const [, quoted, plain, end] of text.replace(/^\uFEFF/, '').matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g)) {
    rows.at(-1).push(quoted === undefined ? plain : quoted.replaceAll('""', '"'));
    if (end !== ',') rows.push([]);
  }
  const [header, ...body] = rows.filter(row => row.length > 1);
  return body.map(row => Object.fromEntries(header.map((name, i) => [name, row[i] ?? ''])));
}

// Returns malicious extensions that link to a source, without the IDs in `exceptions`
export function selectEntries(rows, exceptions = []) {
  const entries = rows
    .filter(row => REASONS[row.reason] && /^[a-p]{32}$/.test(row.extension_id) && isWebLink(row.source))
    .filter(row => !exceptions.includes(row.extension_id))
    .map(row => [row.extension_id, {
      reason: REASONS[row.reason],
      source: row.source,
      ...(/^[\d.]+$/.test(row.version) && { version: row.version })
    }]);
  return Object.fromEntries(entries.sort(([a], [b]) => (a < b ? -1 : 1)));
}

function isWebLink(text) {
  return URL.canParse(text) && new URL(text).protocol === 'https:';
}

// Throws if the new list is too small, or its size changed too much
export function checkEntries(entries, previous = {}) {
  const count = Object.keys(entries).length;
  const before = Object.keys(previous).length;
  if (count < MIN_ENTRIES) throw new Error(`Only ${count} entries. The source may have changed its format.`);
  if (before > 0 && (count < before * 0.8 || count > before * 2)) {
    throw new Error(`Went from ${before} to ${count} entries. Check the source.`);
  }
}

async function downloadOnce(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error(`Download failed: ${response.status}`);
  return response.text();
}

// Downloads a file, and tries again after each delay if that fails
export async function download(url, delays = RETRY_AFTER_SECONDS) {
  for (const seconds of delays) {
    try {
      return await downloadOnce(url);
    } catch (error) {
      console.log(`${error.message}. Trying again in ${seconds} seconds.`);
      await new Promise(resolve => setTimeout(resolve, seconds * 1000));
    }
  }
  return downloadOnce(url);
}

async function main(file) {
  const csv = await download(SOURCE);

  const { ids } = JSON.parse(fs.readFileSync(new URL('./reported-exceptions.json', import.meta.url), 'utf-8'));
  const previous = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf-8')).extensions : {};
  const extensions = selectEntries(parseCSV(csv), ids);
  checkEntries(extensions, previous);

  fs.writeFileSync(file, `${JSON.stringify({
    updated: new Date().toISOString().slice(0, 10),
    credit: 'Modified from malext.io (malicious_extension_sentry), CC BY 4.0. https://github.com/toborrm9/malicious_extension_sentry',
    extensions
  }, null, 1)}\n`);
  console.log(`${Object.keys(extensions).length} entries (before: ${Object.keys(previous).length})`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv[2]);
