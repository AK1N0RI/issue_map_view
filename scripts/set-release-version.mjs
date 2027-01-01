import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

// Usage: node scripts/set-release-version.mjs <project directory> [release tags...]
// Writes the next release version to both version files and prints it. The version is one patch above
// the latest v<major>.<minor>.<patch> tag, or the source version when that is higher.
const [projectDirectory, ...tags] = process.argv.slice(2);
const parse = (version) => version.match(/^(\d+)\.(\d+)\.(\d+)$/)?.slice(1).map(Number);
const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

const files = await Promise.all(['package.json', 'src/manifest.json'].map(async (name) => {
  const filePath = path.join(projectDirectory, name);
  const text = await readFile(filePath, 'utf8');
  return { filePath, text, version: JSON.parse(text).version };
}));
const source = parse(files[0].version);
if (!source || files.some((file) => file.version !== files[0].version)) {
  throw new Error('package.json and src/manifest.json must have the same stable semantic version');
}
const latest = tags
  .map((tag) => (tag.startsWith('v') ? parse(tag.slice(1)) : null))
  .filter(Boolean)
  .sort(compare)
  .at(-1);
const next = latest && compare(latest, source) >= 0
  ? [latest[0], latest[1], latest[2] + 1]
  : source;
const version = next.join('.');
await Promise.all(files.map(({ filePath, text }) => (
  writeFile(filePath, text.replace(/("version"\s*:\s*")[^"]*"/, `$1${version}"`))
)));
console.log(version);
