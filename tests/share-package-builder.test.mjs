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
const version = 'v0.6.3';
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

function validateSourcePins(pins) {
  const script = [
    'import importlib.util,json,sys',
    'spec=importlib.util.spec_from_file_location("share_builder",sys.argv[1])',
    'module=importlib.util.module_from_spec(spec)',
    'spec.loader.exec_module(module)',
    'module.validate_source_pins(json.loads(sys.stdin.read()))',
  ].join(';');
  return spawnSync('python', ['-B', '-c', script, builderPath], {
    input: JSON.stringify(pins),
    encoding: 'utf8',
    windowsHide: true,
  });
}

function inspectManifest(zipPath) {
  const result = execFileSync('python', [
    '-c',
    'import json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); root=sys.argv[2]; print(json.dumps(json.loads(z.read(f"{root}/SHARE-MANIFEST.json"))))',
    zipPath, `antigravity-optimization-skills-${version}`,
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
  assert.equal(sourceManifest.version, version);
  assert.equal(sourceManifest.candidate, true);
  assert.equal(typeof sourceManifest.sourceWorkingTreeDirty, 'boolean');
  assert.ok(/^[0-9a-f]{40}$/u.test(sourceManifest.sourceHead));
  assert.ok(sourceManifest.files.some((entry) => entry.path === 'skills/antigravity-benign-request-triage/references/examples.md'));
  const routeIntentPath = 'skills/antigravity-benign-request-triage/scripts/route-intent.cjs';
  const routeIntent = readFileSync(join(repositoryRoot, routeIntentPath));
  assert.ok(sourceManifest.files.some((entry) => entry.path === routeIntentPath && entry.sha256 === createHash('sha256').update(routeIntent).digest('hex')));
  assert.ok(sourceManifest.files.some((entry) => entry.path === 'skills/antigravity-memory-security/SKILL.md'));
  for (const file of [
    'antigravity-learning-review/SKILL.md',
    'antigravity-learning-review/scripts/compare-probes.cjs',
    'antigravity-learning-review/scripts/replay-table-probe.cjs',
    'antigravity-learning-review/scripts/harness-evolve.cjs',
    'antigravity-learning-review/scripts/replay-harness-evolve.cjs',
    'antigravity-delivery-evidence/scripts/assert-no-wrap.cjs',
    'antigravity-delivery-evidence/scripts/measurement-contract.cjs',
    'antigravity-memory-security/scripts/memory-security-adapter.mjs',
  ]) {
    const path = 'skills/' + file;
    const sha256 = createHash('sha256').update(readFileSync(join(repositoryRoot, path))).digest('hex');
    assert.ok(sourceManifest.files.some(entry => entry.path === path && entry.sha256 === sha256), path);
  }
  const sourcePin = sourceManifest.sourcePins.qoderOptimization;
  assert.equal(sourcePin.version, 'v0.4.2');
  assert.equal(sourcePin.tag, 'v0.4.2');
  assert.equal(sourcePin.status, 'pinned');
  assert.equal(sourcePin.commit, 'e01e633f481d37d1da8fe5011017ec417172ebf9');
  assert.deepEqual(sourcePin.coreArtifact, {
    name: 'Qoder-Optimization-0.4.2.zip',
    sha256: 'b0553de4ea4d48de5c6f6be2a5c0de15ea83fdd39bdd7e84bcab6d8707fdd08c',
  });
  assert.equal(sourcePin.releaseVerification.status, 'pending');

  const fileManifest = readFileSync(`${firstZip}.files.sha256`, 'utf8')
    .trim()
    .split(/\r?\n/u);
  assert.equal(fileManifest.length, sourceManifest.files.length + 1);
  assert.ok(fileManifest.every((line) => new RegExp(`^[0-9a-f]{64}  antigravity-optimization-skills-${version.replaceAll('.', '\\.')}\\/`, 'u').test(line)));
  assert.equal(fileManifest.some((line) => /\/tests\//u.test(line)), false);
});

test('short-root ZIP extracts at a deep Windows destination and runs the packaged skill', () => {
  const zip = join(temporaryRoot, 'short.zip');
  const result = build(zip, '--short-root');
  assert.equal(result.status, 0, result.stderr);

  // A 115-character destination put the original tray scripts at 260 and 262 characters.
  const destinationLength = 115;
  const destination = join(temporaryRoot, 'deep'.padEnd(destinationLength - temporaryRoot.length - 1, 'x'));
  const root = `ag-${version}`;
  execFileSync('python', ['-m', 'zipfile', '-e', zip, destination], { windowsHide: true });
  const unpacked = join(destination, root);
  const manifest = JSON.parse(readFileSync(join(unpacked, 'SHARE-MANIFEST.json'), 'utf8'));
  const standard = join(temporaryRoot, 'standard.zip');
  const baseline = build(standard);
  assert.equal(baseline.status, 0, baseline.stderr);
  assert.deepEqual(manifest, inspectManifest(standard));
  const hashes = readFileSync(`${zip}.files.sha256`, 'utf8').trim().split(/\r?\n/u);
  assert.equal(hashes.length, manifest.files.length + 1);
  const expected = new Set(manifest.files.map(file => root + '/' + file.path));
  expected.add(root + '/SHARE-MANIFEST.json');
  for (const line of hashes) {
    const [digest, path] = line.split('  ');
    assert.ok(expected.delete(path), path);
    assert.ok(destinationLength + 1 + path.length < 260, path);
    const bytes = readFileSync(join(destination, path));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), digest, path);
  }
  assert.equal(expected.size, 0);

  const scripts = join(unpacked, 'skills', 'antigravity-learning-review', 'scripts');
  const input = execFileSync(process.execPath, [join(scripts, 'replay-table-probe.cjs')], { windowsHide: true });
  const report = execFileSync(process.execPath, [join(scripts, 'compare-probes.cjs')], {
    input, encoding: 'utf8', windowsHide: true,
  });
  assert.equal(JSON.parse(report).selected, 'tol2');
  const selfTestOut = execFileSync(process.execPath, [join(scripts, 'harness-evolve.cjs'), '--selftest'], {
    encoding: 'utf8', windowsHide: true,
  });
  assert.match(selfTestOut, /^PASS harness-evolve\.cjs --selftest \(checks=6\)/);
  const evoReplay = execFileSync(process.execPath, [join(scripts, 'replay-harness-evolve.cjs')], {
    encoding: 'utf8', windowsHide: true,
  });
  assert.equal(JSON.parse(evoReplay).ok, true);
});

test('release mode checks verified upstream pins and clean source identity', () => {
  const zip = join(temporaryRoot, 'release.zip');
  const dirty = execFileSync('git', ['-C', repositoryRoot, 'status', '--porcelain', '--untracked-files=all'], { encoding: 'utf8' });
  const result = build(zip, '--release');
  const sourcePins = JSON.parse(readFileSync(join(repositoryRoot, 'SOURCE-PINS.json'), 'utf8'));
  if (sourcePins.qoderCandidateDelta.status === 'pending' || sourcePins.qoderCandidateDelta.releaseVerification.status === 'pending') {
    assert.equal(result.status, 2);
    assert.match(result.stderr, /immutable and publicly verified Qoder v0\.4\.4 source and core artifact/u);
    return;
  }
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

test('source pin validation rejects tag, commit, archive and publication mismatches', () => {
  const sourcePins = JSON.parse(readFileSync(join(repositoryRoot, 'SOURCE-PINS.json'), 'utf8'));
  assert.equal(validateSourcePins(sourcePins).status, 0);

  const invalid = [
    (pins) => { pins.qoderCandidateDelta.corePackagePaths.push('scripts/continuity.cjs'); },
    (pins) => { delete pins.qoderCandidateDelta.corePackageSha256['scripts/continuity.cjs']; },
    (pins) => { pins.qoderCandidateDelta.corePackageSha256['.github/continuity-prune.test.js'] = '1'.repeat(64); },
    (pins) => { pins.qoderCandidateDelta.corePackageSha256['scripts/continuity.cjs'] = '1'.repeat(64); },
    (pins) => { pins.qoderCandidateDelta.corePackageSha256['scripts/continuity.cjs'] = 'bad-digest'; },
    (pins) => { pins.qoderOptimization.tag = 'v0.4.1'; },
    (pins) => { pins.qoderOptimization.commit = 'e01e633f'; },
    (pins) => { pins.qoderOptimization.commit = 'a'.repeat(40); },
    (pins) => { pins.qoderOptimization.coreArtifact.name = 'Qoder-Optimization-0.4.1.zip'; },
    (pins) => { pins.qoderOptimization.coreArtifact.sha256 = 'b'.repeat(63); },
    (pins) => { pins.qoderOptimization.coreArtifact.sha256 = 'b'.repeat(64); },
    (pins) => { pins.qoderOptimization.releaseVerification = { status: 'verified', url: null, verifiedAt: null }; },
    (pins) => { pins.qoderOptimization.releaseVerification.url = 'https://github.com/liushikuan63/Qoder-Optimization/releases/tag/v0.4.2'; },
    (pins) => {
      pins.qoderOptimization.releaseVerification = {
        status: 'verified',
        url: 'https://github.com/liushikuan63/Qoder-Optimization/releases/tag/v0.4.2-extra',
        verifiedAt: '2026-12-12T04:00:00Z',
      };
    },
    (pins) => {
      pins.qoderOptimization.releaseVerification = {
        status: 'verified',
        url: 'https://github.com/liushikuan63/Qoder-Optimization/releases/tag/v0.4.2',
        verifiedAt: '   ',
      };
    },
  ];

  for (const mutate of invalid) {
    const candidate = structuredClone(sourcePins);
    mutate(candidate);
    assert.equal(validateSourcePins(candidate).status, 1);
  }

  const verified = structuredClone(sourcePins);
  verified.qoderOptimization.releaseVerification = {
    status: 'verified',
    url: 'https://github.com/liushikuan63/Qoder-Optimization/releases/tag/v0.4.2',
    verifiedAt: '2026-12-12T04:00:00Z',
  };
  assert.equal(validateSourcePins(verified).status, 0);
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
