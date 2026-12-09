// Verifies that en.json and tr.json define exactly the same keys, and that every key used in the source exists.
// Run with: npm run i18n:check
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const load = (lng) => JSON.parse(readFileSync(join(root, 'i18n', 'locales', `${lng}.json`), 'utf8'));

function flatten(obj, prefix = '') {
  return Object.entries(obj).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return value && typeof value === 'object' ? flatten(value, path) : [path];
  });
}

const en = new Set(flatten(load('en')));
const tr = new Set(flatten(load('tr')));
const missingInTr = [...en].filter((k) => !tr.has(k));
const missingInEn = [...tr].filter((k) => !en.has(k));

function sourceFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return name === 'i18n' ? [] : sourceFiles(full);
    return /\.(jsx?|mjs)$/.test(name) ? [full] : [];
  });
}

// Static keys referenced as t('a.b') / i18n.t('a.b') / label: 'a.b' must exist.
const used = new Set();
for (const file of sourceFiles(root)) {
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(/\bt\('([A-Za-z0-9_.]+)'/g)) used.add(m[1]);
  for (const m of text.matchAll(/(?:label|hint): '([a-z][A-Za-z]*\.[A-Za-z0-9_.]+)'/g)) used.add(m[1]);
}
const undefinedKeys = [...used].filter((k) => !en.has(k));

const problems = [
  ...missingInTr.map((k) => `missing in tr.json: ${k}`),
  ...missingInEn.map((k) => `missing in en.json: ${k}`),
  ...undefinedKeys.map((k) => `used in code but not defined: ${k}`),
];

if (problems.length) {
  console.error(`i18n check failed:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`i18n check passed: ${en.size} keys in en.json and tr.json match exactly; ${used.size} keys used in code are all defined.`);
