import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../../scripts/increment-version.mjs', import.meta.url));

async function createProject(t, packageVersion, manifestVersion) {
  const directory = await mkdtemp(path.join(tmpdir(), 'increment-version-'));
  t.after(() => rm(directory, { recursive: true }));
  await mkdir(path.join(directory, 'src'));
  await writeFile(path.join(directory, 'package.json'), `{\n  "version": "${packageVersion}"\n}\n`);
  await writeFile(
    path.join(directory, 'src/manifest.json'),
    `{\n  "manifest_version": 3,\n  "version": "${manifestVersion}",\n  "icons": { "16": "a.png" }\n}\n`
  );
  return directory;
}

test('raises the patch version in both files without reformatting them', async (t) => {
  const directory = await createProject(t, '1.0.9', '1.0.9');
  assert.equal(execFileSync(process.execPath, [script, directory], { encoding: 'utf8' }), '1.0.10\n');
  assert.equal(await readFile(path.join(directory, 'package.json'), 'utf8'), '{\n  "version": "1.0.10"\n}\n');
  assert.equal(
    await readFile(path.join(directory, 'src/manifest.json'), 'utf8'),
    '{\n  "manifest_version": 3,\n  "version": "1.0.10",\n  "icons": { "16": "a.png" }\n}\n'
  );
});

test('leaves both files unchanged when their versions differ', async (t) => {
  const directory = await createProject(t, '1.0.1', '1.0.2');
  assert.throws(() => execFileSync(process.execPath, [script, directory], { stdio: 'pipe' }));
  assert.match(await readFile(path.join(directory, 'package.json'), 'utf8'), /"1\.0\.1"/);
});
