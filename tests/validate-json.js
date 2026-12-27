// JSON validation script for CI
import fs from 'node:fs';

const files = [
  'manifest.json',
  'tests/test-data.json',
  ...fs.readdirSync('data').filter(name => name.endsWith('.json')).map(name => `data/${name}`)
];
let failed = false;

files.forEach(file => {
  try {
    JSON.parse(fs.readFileSync(file, 'utf-8'));
    console.log(`✓ ${file}`);
  } catch (e) {
    console.error(`✗ ${file}: ${e.message}`);
    failed = true;
  }
});

process.exit(failed ? 1 : 0);
