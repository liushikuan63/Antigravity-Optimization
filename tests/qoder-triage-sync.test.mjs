import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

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
    const text = read(`skills/${name}/SKILL.md`).replaceAll('\r\n', '\n');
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
  assert.match(ui, /location\.pathname/);
  assert.doesNotMatch(ui, /location\.pathname \+ location\.search/);
  assert.match(ui, /--coverage-file/);
  assert.doesNotMatch(ui, /node scripts\/assert-edge-gutter/);
  assert.doesNotMatch(ui, /assert-edge-gutter\.cjs|assert-layout-collapse\.cjs|assert-shortscreen\.cjs/);
});

test('Qoder v0.4.4 delta pins commit, archive and every source file separately from release verification', () => {
  const pins = JSON.parse(read('SOURCE-PINS.json'));
  const delta = pins.qoderCandidateDelta;
  assert.equal(delta.version, 'v0.4.4');
  assert.equal(delta.status, 'pinned');
  assert.equal(delta.commit, 'f7c15213249753077a5277c25f992855f1596727');
  assert.deepEqual(delta.coreArtifact, {
    name: 'Qoder-Optimization-0.4.4.zip',
    sha256: '323112511a105d95d0ff3d552f63bd000ec35a29b4fbdfd6331f72aa6e39fa09',
  });
  assert.deepEqual(delta.releaseVerification, { status: 'verified', url: 'https://github.com/liushikuan63/Qoder-Optimization/releases/tag/v0.4.4', verifiedAt: '2026-12-14T17:06:04Z' });
  assert.equal(delta.paths.length, 30);
  assert.equal(new Set(delta.paths).size, delta.paths.length);
  assert.deepEqual(Object.keys(delta.sourceFileHashes).sort(), [...delta.paths].sort());
  assert.equal(Object.values(delta.sourceFileHashes).every(hash => /^[0-9a-f]{64}$/.test(hash)), true);
  assert.equal(delta.corePackagePaths.length, 26);
  assert.deepEqual(Object.keys(delta.corePackageSha256).sort(), [...delta.corePackagePaths].sort());
  const normalized = delta.corePackagePaths.filter(name => delta.corePackageSha256[name] !== delta.sourceFileHashes[name]);
  assert.deepEqual(normalized.map(name => name.split('/').at(-1)).sort(), [
    'control-icon.ps1', 'tray-inventory.ps1', 'win32-tray.ps1',
  ]);
  assert.equal(delta.sourceOnlyPaths.length, 4);
  assert.deepEqual([...delta.corePackagePaths, ...delta.sourceOnlyPaths].sort(), [...delta.paths].sort());
  assert.equal(delta.licenseSha256, 'b22c4b160b3009d41a626c558dcee2e824bddc255752eb33df63c58c591c8149');
  assert.ok(delta.paths.includes('skills/electron-app-stuck-spinner-triage/references/electron-asar-code-forensics/scripts/asar-peek.cjs'));
  assert.ok(delta.paths.includes('scripts/continuity.cjs'));
  assert.ok(delta.paths.includes('scripts/memory-risk-guard.js'));
  assert.ok(delta.paths.includes('skills/verify-ui-in-browser/scripts/measurement-contract.test.cjs'));
});

async function collectFixedEdge({ inner, outer, layout, direction = 'ltr', adapter = {} }) {
  const checklist = read('skills/antigravity-delivery-evidence/references/table-layout-checklist.md');
  const collector = checklist.match(/```js\r?\n([\s\S]*?)```/)[1];
  const rect = () => ({ left: 700, right: 800, width: 100, height: 40 });
  const fixedCell = {
    getBoundingClientRect: rect,
    classList: { contains: name => name === 'el-table-fixed-column--right' },
    closest: () => null,
  };
  const table = {
    getBoundingClientRect: rect,
    getAttribute: () => 'replace-with-real-table-name',
    querySelector(selector) {
      // A combined selector returns the outer wrapper first in document order.
      if (selector.split(/,\s*/).includes('.el-table__body-wrapper')) return outer;
      if (selector === '.el-table__body-wrapper .el-scrollbar__wrap') return inner;
      return null;
    },
    querySelectorAll: selector => selector.includes('td.el-table-fixed-column--right') ? [fixedCell] : [],
  };
  let frames = 0;
  const result = await vm.runInNewContext(collector.replace("scrollModel: 'ltr',", "scrollModel: 'ltr', ...adapter,"), {
    adapter,
    location: { pathname: '/records', search: '' },
    document: { querySelectorAll: () => [table] },
    getComputedStyle: () => ({ direction, opacity: '1' }),
    requestAnimationFrame(callback) {
      frames += 1;
      layout?.(frames);
      callback();
    },
  });
  return result.tables[0].fixedChecks[0].reachedLogicalEdge;
}

test('column collector scrolls the inner viewport and falls back only when it is absent', async () => {
  const outer = { scrollLeft: 0, scrollWidth: 914, clientWidth: 800 };
  const inner = { scrollLeft: 0, scrollWidth: 1194, clientWidth: 800 };
  assert.equal(await collectFixedEdge({ inner, outer }), true);
  assert.equal(inner.scrollLeft, 394);
  assert.equal(outer.scrollLeft, 0);
  inner.scrollWidth = inner.clientWidth;
  assert.equal(await collectFixedEdge({ inner, outer }), false);
  assert.equal(outer.scrollLeft, 0);
  outer.scrollWidth = outer.clientWidth;
  assert.equal(await collectFixedEdge({ outer }), false);
  outer.scrollWidth = 914;
  assert.equal(await collectFixedEdge({ outer }), true);
  assert.equal(outer.scrollLeft, 114);
  assert.equal(await collectFixedEdge({}), false);
});

test('column collector retries a changed scroll boundary once and rejects drift or a stalled viewport', async () => {
  const inner = { scrollLeft: 0, scrollWidth: 1194, clientWidth: 800 };
  const grow = frame => {
    if (frame === 2) inner.scrollWidth = 1234;
  };
  assert.equal(await collectFixedEdge({ inner, layout: grow }), true);
  assert.equal(inner.scrollLeft, 434);
  const drift = frame => {
    if (frame % 2 === 0) inner.scrollWidth += 1;
  };
  assert.equal(await collectFixedEdge({ inner, layout: drift }), false);
  assert.equal(inner.scrollLeft, 435);
  assert.equal(inner.scrollWidth, 1236);
  inner.scrollWidth = inner.clientWidth + 1;
  const stall = () => { inner.scrollLeft = 0; };
  assert.equal(await collectFixedEdge({ inner, layout: stall }), false);
  assert.equal(await collectFixedEdge({ inner }), true);
  const collapse = () => {
    inner.scrollWidth = inner.clientWidth;
    inner.scrollLeft = 0;
  };
  assert.equal(await collectFixedEdge({ inner, layout: collapse }), false);
});

test('column collector requires the RTL adapter to confirm the right fixed side at logical start', async () => {
  const inner = { scrollLeft: -90, scrollWidth: 914, clientWidth: 800 };
  assert.equal(await collectFixedEdge({ inner, direction: 'rtl' }), false);
  let attempts = 0;
  const adapter = {
    scrollModel: 'rtl-negative',
    reachLogicalEdge(viewport, edge) {
      attempts += 1;
      assert.equal(viewport, inner);
      assert.equal(edge, 'start');
      viewport.scrollLeft = 0;
    },
    isAtLogicalEdge: (viewport, edge) => edge === 'start' && viewport.scrollLeft === 0,
  };
  const rtl = { inner, direction: 'rtl', adapter };
  const grow = frame => {
    if (frame === 2) inner.scrollWidth += 1;
  };
  assert.equal(await collectFixedEdge({ ...rtl, layout: grow }), true);
  assert.equal(attempts, 2);
  assert.equal(await collectFixedEdge({ ...rtl, direction: '' }), false);
  inner.scrollWidth = inner.clientWidth;
  assert.equal(await collectFixedEdge(rtl), false);
  assert.equal(attempts, 2);
  inner.scrollWidth = 914;
  assert.equal(await collectFixedEdge({ ...rtl, layout: () => { inner.scrollWidth += 1; } }), false);
  assert.equal(attempts, 4);
  assert.equal(await collectFixedEdge({ ...rtl, adapter: { ...adapter, reachLogicalEdge: async () => false } }), false);
  adapter.isAtLogicalEdge = () => false;
  assert.equal(await collectFixedEdge(rtl), false);
});
