import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(dirname(dirname(fileURLToPath(import.meta.url))));
const builderPath = join(repositoryRoot, 'scripts', 'build-share-package.py');
const temporaryRoot = mkdtempSync(join(tmpdir(), 'antigravity-share-package-'));

test.after(() => {
  rmSync(temporaryRoot, { recursive: true, force: true });
});

function build(outputPath, ...options) {
  return spawnSync('python', [builderPath, '--output', outputPath, ...options], {
    encoding: 'utf8',
    windowsHide: true,
  });
}

function inspectManifest(zipPath) {
  const result = execFileSync('python', [
    '-c',
    'import json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); print(json.dumps(json.loads(z.read("antigravity-optimization-skills-v0.6.1/SHARE-MANIFEST.json"))))',
    zipPath,
  ], { encoding: 'utf8', windowsHide: true });
  return JSON.parse(result);
}

test('builder produces repeatable ZIP bytes and complete package manifests', () => {
  const firstZip = join(temporaryRoot, 'first.zip');
  const secondZip = join(temporaryRoot, 'second.zip');
  const first = build(firstZip);
  const second = build(secondZip);

  assert.equal(first.status, 0, first.stderr);
  assert.equal(second.status, 0, second.stderr);
  const firstBytes = readFileSync(firstZip);
  const secondBytes = readFileSync(secondZip);
  const firstHash = createHash('sha256').update(firstBytes).digest('hex');
  const secondHash = createHash('sha256').update(secondBytes).digest('hex');
  assert.equal(firstHash, secondHash);
  assert.equal(readFileSync(`${firstZip}.sha256`, 'utf8').split(/\s+/u)[0], firstHash);
  assert.equal(readFileSync(`${secondZip}.sha256`, 'utf8').split(/\s+/u)[0], secondHash);

  const sourceManifest = inspectManifest(firstZip);
  assert.equal(sourceManifest.version, 'v0.6.1');
  assert.equal(sourceManifest.candidate, true);
  assert.equal(typeof sourceManifest.sourceWorkingTreeDirty, 'boolean');
  assert.ok(/^[0-9a-f]{40}$/u.test(sourceManifest.sourceHead));
  assert.ok(sourceManifest.files.some((entry) => entry.path === 'skills/antigravity-benign-request-triage/references/examples.md'));
  assert.ok(sourceManifest.files.some((entry) => entry.path === 'skills/antigravity-memory-security/SKILL.md'));

  const fileManifest = readFileSync(`${firstZip}.files.sha256`, 'utf8')
    .trim()
    .split(/\r?\n/u);
  assert.equal(fileManifest.length, sourceManifest.files.length + 1);
  assert.ok(fileManifest.every((line) => /^[0-9a-f]{64}  antigravity-optimization-skills-v0\.6\.1\//u.test(line)));
  assert.equal(fileManifest.some((line) => /\/tests\//u.test(line)), false);
});

test('release mode requires a clean source commit and records its identity', () => {
  const zip = join(temporaryRoot, 'release.zip');
  const dirty = execFileSync('git', ['-C', repositoryRoot, 'status', '--porcelain', '--untracked-files=all'], { encoding: 'utf8' });
  const result = build(zip, '--release');
  if (dirty.trim()) {
    assert.equal(result.status, 2);
    assert.match(result.stderr, /clean source checkout/u);
    return;
  }
  assert.equal(result.status, 0, result.stderr);
  const manifest = inspectManifest(zip);
  assert.equal(manifest.candidate, false);
  assert.equal(manifest.sourceWorkingTreeDirty, false);
  assert.equal(manifest.sourceHead, execFileSync('git', ['-C', repositoryRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim());
  assert.ok(manifest.files.some((entry) => entry.path === 'notices/LICENSE-Qoder-Optimization.txt'));
});

test('builder refuses an output path inside the source checkout', () => {
  const insidePath = join(repositoryRoot, 'must-not-create-candidate.zip');
  const result = build(insidePath);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /outside the source checkout/u);
});

test('builder requires an explicit replacement flag for existing output', () => {
  const outputPath = join(temporaryRoot, 'existing.zip');
  const first = build(outputPath);
  assert.equal(first.status, 0, first.stderr);

  const second = build(outputPath);
  assert.notEqual(second.status, 0);
  assert.match(second.stderr, /pass --force/u);
  assert.ok(readFileSync(`${outputPath}.sha256`, 'utf8').includes(outputPath.split(/[\\/]/u).at(-1)));
});
