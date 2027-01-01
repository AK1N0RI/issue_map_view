import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../../scripts/set-release-version.mjs', import.meta.url));

async function createProject(t, packageVersion, manifestVersion) {
  const directory = await mkdtemp(path.join(tmpdir(), 'set-release-version-'));
  t.after(() => rm(directory, { recursive: true }));
  await mkdir(path.join(directory, 'src'));
  await writeFile(path.join(directory, 'package.json'), `{\n  "version": "${packageVersion}"\n}\n`);
  await writeFile(
    path.join(directory, 'src/manifest.json'),
    `{\n  "manifest_version": 3,\n  "version": "${manifestVersion}",\n  "icons": { "16": "a.png" }\n}\n`
  );
  return directory;
}

function setVersion(directory, tags) {
  return execFileSync(process.execPath, [script, directory, ...tags], { encoding: 'utf8', stdio: 'pipe' });
}

test('releases one patch above the latest tag without reformatting the files', async (t) => {
  const directory = await createProject(t, '1.0.2', '1.0.2');
  assert.equal(setVersion(directory, ['v1.0.9', 'v1.0.10', 'v0.9.99', 'v2.0.0-beta', 'other']), '1.0.11\n');
  assert.equal(await readFile(path.join(directory, 'package.json'), 'utf8'), '{\n  "version": "1.0.11"\n}\n');
  assert.equal(
    await readFile(path.join(directory, 'src/manifest.json'), 'utf8'),
    '{\n  "manifest_version": 3,\n  "version": "1.0.11",\n  "icons": { "16": "a.png" }\n}\n'
  );
});

test('uses the source version when it is higher than every tag', async (t) => {
  for (const [source, tags, expected] of [
    ['1.0.2', ['v1.0.0', 'v1.0.1'], '1.0.2'],
    ['1.0.2', ['v1.0.2'], '1.0.3'],
    ['1.1.0', ['v1.0.25'], '1.1.0'],
    ['2.0.0', ['v1.9.9'], '2.0.0'],
    ['1.0.0', [], '1.0.0'],
  ]) {
    assert.equal(setVersion(await createProject(t, source, source), tags), `${expected}\n`);
  }
});

test('leaves both files unchanged when their versions differ', async (t) => {
  const directory = await createProject(t, '1.0.1', '1.0.2');
  assert.throws(() => setVersion(directory, ['v1.0.2']));
  assert.match(await readFile(path.join(directory, 'package.json'), 'utf8'), /"1\.0\.1"/);
});
