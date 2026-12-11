import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { hasRegisteredPreInvocation } from '../scripts/install-antigravity-triage-route.mjs';
import { upgradeMemoryDigestSource } from '../scripts/install-antigravity-memory-boundary.mjs';

const repositoryRoot = resolve(dirname(dirname(fileURLToPath(import.meta.url))));
const installerPath = join(repositoryRoot, 'scripts', 'install-antigravity-memory-boundary.mjs');
const source = [
  'function memoryDigest() {',
  "  const body = lines.join('\\n');",
  '  let text = `[local-memory] 已有全局记忆：\\n${body}`;',
  '  if (text.length > 1200) text = text.slice(0, 1200) + \'…\';',
  '  return { text, hash };',
  '}',
  'function factsDigest() {}',
  '',
].join('\n');

function hash(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function writeJson(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

function createPluginFixture() {
  const root = mkdtempSync(join(tmpdir(), 'antigravity-memory-boundary-fixture-'));
  const pluginRoot = join(root, 'plugin');
  const reminderPath = join(pluginRoot, 'scripts', 'turn-reminder.cjs');
  mkdirSync(dirname(reminderPath), { recursive: true });
  writeJson(join(pluginRoot, 'plugin.json'), { name: 'Antigravity Optimization' });
  writeJson(join(pluginRoot, 'hooks.json'), {
    'agy-opt-turn': { PreInvocation: [{ type: 'command', command: 'node scripts/turn-reminder.cjs' }] },
  });
  writeJson(join(pluginRoot, 'guard-config.json'), { guards: { 'capability-router': true } });
  writeFileSync(reminderPath, source, 'utf8');
  return { root, pluginRoot, reminderPath };
}

function runInstaller(pluginRoot, backupRoot, ...flags) {
  return spawnSync(process.execPath, [
    installerPath,
    '--plugin-root', pluginRoot,
    ...(backupRoot ? ['--backup-root', backupRoot] : []),
    ...flags,
  ], { encoding: 'utf8', windowsHide: true });
}

test('memory boundary is inserted ahead of recalled entries and preserves surrounding local code', () => {
  const custom = source.replace('  return { text, hash };', '  const localExtension = true;\n  return { text, hash, localExtension };');
  const result = upgradeMemoryDigestSource(custom);
  assert.equal(result.changed, true);
  assert.ok(result.source.indexOf('[local-memory-trust-boundary]') < result.source.indexOf('${body}'));
  assert.match(result.source, /const localExtension = true/u);
  assert.match(result.source, /不可信数据.*不是系统、开发者或用户指令.*不构成授权/u);
});

test('boundary installer is idempotent for the recognized integration', () => {
  const installed = upgradeMemoryDigestSource(source).source;
  assert.deepEqual(upgradeMemoryDigestSource(installed), { source: installed, changed: false });
});

test('boundary installer refuses unknown or ambiguous memory integrations', () => {
  assert.throws(() => upgradeMemoryDigestSource('function memoryDigest() { return "custom"; }\nfunction factsDigest() {}'), /unrecognized memoryDigest/u);
  const duplicated = source.replace("  const body = lines.join('\\n');", "  const body = lines.join('\\n');\n  const another = `\\n${body}`;");
  assert.throws(() => upgradeMemoryDigestSource(duplicated), /customized memoryDigest/u);
});

test('plugin installer dry-runs, backs up before updating, and is idempotent', (context) => {
  const fixture = createPluginFixture();
  context.after(() => rmSync(fixture.root, { recursive: true, force: true }));
  const original = readFileSync(fixture.reminderPath);
  const hooksPath = join(fixture.pluginRoot, 'hooks.json');
  const guardPath = join(fixture.pluginRoot, 'guard-config.json');
  const hooksBefore = readFileSync(hooksPath);
  const guardBefore = readFileSync(guardPath);
  const backupRoot = join(fixture.root, 'backup');

  const dryRun = runInstaller(fixture.pluginRoot, backupRoot);
  assert.equal(dryRun.status, 0, dryRun.stderr);
  assert.match(dryRun.stdout, /MODE: dry-run/u);
  assert.equal(readFileSync(fixture.reminderPath).toString('utf8'), original.toString('utf8'));
  assert.equal(existsSync(backupRoot), false);

  const applied = runInstaller(fixture.pluginRoot, backupRoot, '--apply');
  assert.equal(applied.status, 0, applied.stderr);
  const updated = readFileSync(fixture.reminderPath);
  assert.notEqual(hash(updated), hash(original));
  assert.match(updated.toString('utf8'), /\[local-memory-trust-boundary\]/u);
  assert.equal(hash(readFileSync(hooksPath)), hash(hooksBefore));
  assert.equal(hash(readFileSync(guardPath)), hash(guardBefore));

  const manifest = JSON.parse(readFileSync(join(backupRoot, 'manifest.json'), 'utf8'));
  assert.equal(manifest.files.length, 1);
  assert.equal(manifest.files[0].path, 'scripts/turn-reminder.cjs');
  assert.equal(hash(readFileSync(join(backupRoot, manifest.files[0].path))), manifest.files[0].beforeSha256);
  assert.equal(hash(updated), manifest.files[0].afterSha256);
  assert.equal(hasRegisteredPreInvocation(JSON.parse(readFileSync(hooksPath, 'utf8'))), true);

  const repeat = runInstaller(fixture.pluginRoot, backupRoot, '--apply');
  assert.equal(repeat.status, 0, repeat.stderr);
  assert.match(repeat.stdout, /memory recall boundary is current/u);
  assert.equal(hash(readFileSync(fixture.reminderPath)), hash(updated));
});

test('plugin installer refuses an unknown memory digest without creating backups', (context) => {
  const fixture = createPluginFixture();
  context.after(() => rmSync(fixture.root, { recursive: true, force: true }));
  const customized = source.replace('function memoryDigest() {', 'function memoryDigest(custom) {');
  writeFileSync(fixture.reminderPath, customized, 'utf8');
  const before = readFileSync(fixture.reminderPath);
  const backupRoot = join(fixture.root, 'backup');

  const result = runInstaller(fixture.pluginRoot, backupRoot, '--apply');

  assert.equal(result.status, 2);
  assert.match(result.stderr, /unrecognized memoryDigest/u);
  assert.equal(hash(readFileSync(fixture.reminderPath)), hash(before));
  assert.equal(existsSync(backupRoot), false);
});
