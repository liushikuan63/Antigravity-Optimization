import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const read = relative => readFileSync(join(root, relative), 'utf8');
const names = [
  'desktop-update-push-triage', 'diagnose-github-actions-quota',
  'diagnose-windows-webview2-blank-window', 'electron-app-stuck-spinner-triage',
  'hid-device-protocol-probe', 'realtime-channel-delivery-triage',
  'spa-loading-hang-triage', 'static-asset-breakage-triage',
];

test('specialist skills expose native discovery metadata and the existing README index', () => {
  const readme = read('README.md');
  for (const name of names) {
    const text = read(`skills/${name}/SKILL.md`);
    assert.ok(text.startsWith(`---\nname: ${name}\n`), name);
    assert.ok(readme.includes(`| \`${name}\` |`), name);
  }
});

test('helper boundaries and protocol/MQ authorization stay explicit in the distribution', () => {
  const electron = read('skills/electron-app-stuck-spinner-triage/SKILL.md');
  const hid = read('skills/hid-device-protocol-probe/SKILL.md');
  const asarPath = join(root, 'skills/electron-app-stuck-spinner-triage/references/electron-asar-code-forensics/scripts/asar-peek.cjs');
  assert.ok(existsSync(asarPath));
  const selfTest = spawnSync(process.execPath, [asarPath, '--selftest'], { encoding: 'utf8', windowsHide: true });
  assert.equal(selfTest.status, 0, selfTest.stderr);
  assert.match(electron, /asar-peek\.cjs/);
  assert.match(electron, /node "\$P"/);
  assert.match(hid, /err=31.*ERROR_GEN_FAILURE/);
  assert.match(hid, /ERROR_NOT_SUPPORTED.*50|50.*ERROR_NOT_SUPPORTED/);
  assert.match(hid, /995.*ERROR_OPERATION_ABORTED/);
  assert.equal(existsSync(join(root, 'skills/hid-device-protocol-probe/scripts/hid-rw-probe.ps1')), false);
  for (const file of ['SKILL.md', 'references/websocket-mq-verification.md']) {
    const realtime = read('skills/realtime-channel-delivery-triage/' + file);
    assert.match(realtime, /协议明确定义/);
    assert.match(realtime, /隔离测试 broker/);
    assert.match(realtime, /生产 broker\/topic.*明确授权/);
  }
});

test('memory source mapping and UI measurements remain independently verifiable', () => {
  const memory = read('skills/antigravity-memory-security/SKILL.md');
  assert.match(memory, /message ID/i);
  assert.match(memory, /excerpt/);
  assert.match(memory, /unkeyed/);
  const ui = read('skills/antigravity-delivery-evidence/references/table-layout-checklist.md');
  assert.match(ui, /location\.pathname \+ location\.search/);
  assert.match(ui, /--coverage-file/);
  assert.doesNotMatch(ui, /node scripts\/assert-edge-gutter/);
});

test('Qoder v0.4.4 delta pins commit, archive and every source file separately from release verification', () => {
  const pins = JSON.parse(read('SOURCE-PINS.json'));
  const delta = pins.qoderCandidateDelta;
  assert.equal(delta.version, 'v0.4.4');
  assert.equal(delta.status, 'pinned');
  assert.equal(delta.commit, 'a1bc05225c4fa9f4cae557965ef7b03214330fa5');
  assert.deepEqual(delta.coreArtifact, {
    name: 'Qoder-Optimization-0.4.4.zip',
    sha256: 'f536b527823a7ceffbe9679c476a76fdc0257f2a803fbb6e1434a21350e8f058',
  });
  assert.deepEqual(delta.releaseVerification, { status: 'pending', url: null, verifiedAt: null });
  assert.equal(delta.paths.length, 30);
  assert.equal(new Set(delta.paths).size, delta.paths.length);
  assert.deepEqual(Object.keys(delta.sourceFileHashes).sort(), [...delta.paths].sort());
  assert.equal(Object.values(delta.sourceFileHashes).every(hash => /^[0-9a-f]{64}$/.test(hash)), true);
  assert.equal(delta.corePackagePaths.length, 26);
  assert.equal(delta.sourceOnlyPaths.length, 4);
  assert.deepEqual([...delta.corePackagePaths, ...delta.sourceOnlyPaths].sort(), [...delta.paths].sort());
  assert.equal(delta.licenseSha256, 'b22c4b160b3009d41a626c558dcee2e824bddc255752eb33df63c58c591c8149');
  assert.ok(delta.paths.includes('skills/electron-app-stuck-spinner-triage/references/electron-asar-code-forensics/scripts/asar-peek.cjs'));
  assert.ok(delta.paths.includes('scripts/continuity.cjs'));
  assert.ok(delta.paths.includes('scripts/memory-risk-guard.js'));
  assert.ok(delta.paths.includes('skills/verify-ui-in-browser/scripts/measurement-contract.test.cjs'));
});
