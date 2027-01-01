import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Raises the patch number in both version files, such as 1.0.1 to 1.0.2, and prints the new version.
const projectDirectory = process.argv[2]
  || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = await Promise.all(['package.json', 'src/manifest.json'].map(async (name) => {
  const filePath = path.join(projectDirectory, name);
  const text = await readFile(filePath, 'utf8');
  return { filePath, text, version: JSON.parse(text).version };
}));
const [{ version }] = files;
if (!/^\d+\.\d+\.\d+$/.test(version) || files.some((file) => file.version !== version)) {
  throw new Error('package.json and src/manifest.json must have the same stable semantic version');
}
const [major, minor, patch] = version.split('.').map(Number);
const nextVersion = `${major}.${minor}.${patch + 1}`;
await Promise.all(files.map(({ filePath, text }) => (
  writeFile(filePath, text.replace(/("version"\s*:\s*")[^"]*"/, `$1${nextVersion}"`))
)));
console.log(nextVersion);
