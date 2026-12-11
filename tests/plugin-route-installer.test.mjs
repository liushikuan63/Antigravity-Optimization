import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(dirname(dirname(fileURLToPath(import.meta.url))));
const installerPath = join(repositoryRoot, 'scripts', 'install-antigravity-triage-route.mjs');
const skillSourceRoot = join(repositoryRoot, 'skills', 'antigravity-benign-request-triage');

function hash(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function writeJson(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

function writeText(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content, 'utf8');
}

function createPluginFixture() {
  const root = mkdtempSync(join(tmpdir(), 'antigravity-triage-plugin-fixture-'));
  const pluginRoot = join(root, 'plugin');
  mkdirSync(pluginRoot, { recursive: true });

  writeJson(join(pluginRoot, 'plugin.json'), { name: 'Antigravity Optimization' });
  writeJson(join(pluginRoot, 'hooks.json'), {
    'agy-opt-turn': { PreInvocation: [{ type: 'command', command: 'node scripts/turn-reminder.cjs' }] },
  });
  writeJson(join(pluginRoot, 'guard-config.json'), { guards: { 'capability-router': true } });
  writeText(join(pluginRoot, 'scripts', 'turn-reminder.cjs'), 'capabilityRouter.suggestLibrarySkills(); capabilityRouter.formatSuggestionHint();\n');
  writeText(join(pluginRoot, 'scripts', 'lib', 'capability-router.cjs'), "'library/index.json'; s.status === 'library';\n");

  writeJson(join(pluginRoot, 'library', 'index.json'), {
    schema: 1,
    count: 2,
    skills: [
      {
        name: 'benign-request-triage',
        description: 'legacy broad route triggers on war and ETL',
        status: 'library',
        coveredBy: '',
        reason: '',
        path: 'library/skills/benign-request-triage/SKILL.md',
      },
      { name: 'unrelated-skill', description: 'keep this route', status: 'library', path: 'library/skills/unrelated/SKILL.md' },
    ],
  });
  writeJson(join(pluginRoot, 'catalog.json'), {
    schema: 1,
    count: 2,
    skills: [
      {
        name: 'benign-request-triage',
        description: 'legacy broad route triggers on war and ETL',
        status: 'library',
        sourcePath: 'skills/benign-request-triage',
      },
      { name: 'unrelated-skill', description: 'keep this catalog entry', status: 'library', sourcePath: 'skills/unrelated' },
    ],
  });
  writeText(join(pluginRoot, 'library', 'skills', 'benign-request-triage', 'SKILL.md'), 'legacy skill body\n');
  writeText(join(pluginRoot, 'library', 'skills', 'benign-request-triage', 'references', 'examples.md'), 'existing examples\n');
  writeText(join(pluginRoot, 'library', 'skills', 'benign-request-triage', 'references', 'research-notes.md'), 'existing research\n');
  return { root, pluginRoot };
}

function runInstaller(pluginRoot, backupRoot, ...flags) {
  return spawnSync(process.execPath, [
    installerPath,
    '--plugin-root', pluginRoot,
    ...(backupRoot ? ['--backup-root', backupRoot] : []),
    ...flags,
  ], { encoding: 'utf8', windowsHide: true });
}

test('installer dry-run leaves the existing plugin untouched', (context) => {
  const fixture = createPluginFixture();
  context.after(() => rmSync(fixture.root, { recursive: true, force: true }));
  const indexPath = join(fixture.pluginRoot, 'library', 'index.json');
  const before = readFileSync(indexPath);
  const backupRoot = join(fixture.root, 'backup-dry-run');

  const result = runInstaller(fixture.pluginRoot, backupRoot);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /MODE: dry-run/u);
  assert.equal(readFileSync(indexPath).toString('utf8'), before.toString('utf8'));
  assert.equal(existsSync(backupRoot), false);
});

test('installer backs up and updates only the legacy route and its two route indexes', (context) => {
  const fixture = createPluginFixture();
  context.after(() => rmSync(fixture.root, { recursive: true, force: true }));
  const backupRoot = join(fixture.root, 'backup-applied');
  const hooksPath = join(fixture.pluginRoot, 'hooks.json');
  const guardPath = join(fixture.pluginRoot, 'guard-config.json');
  const hooksBefore = readFileSync(hooksPath);
  const guardBefore = readFileSync(guardPath);

  const result = runInstaller(fixture.pluginRoot, backupRoot, '--apply');

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /HOOKS.JSON: unchanged/u);
  assert.match(result.stdout, /GUARD-CONFIG.JSON: unchanged/u);
  assert.equal(hash(readFileSync(hooksPath)), hash(hooksBefore));
  assert.equal(hash(readFileSync(guardPath)), hash(guardBefore));

  const index = JSON.parse(readFileSync(join(fixture.pluginRoot, 'library', 'index.json'), 'utf8'));
  const catalog = JSON.parse(readFileSync(join(fixture.pluginRoot, 'catalog.json'), 'utf8'));
  const routeDescription = index.skills.find((entry) => entry.name === 'benign-request-triage').description;
  assert.equal(catalog.skills.find((entry) => entry.name === 'benign-request-triage').description, routeDescription);
  assert.doesNotMatch(routeDescription, /战争|ETL|爬取/u);
  assert.equal(index.skills.find((entry) => entry.name === 'unrelated-skill').description, 'keep this route');
  assert.equal(catalog.skills.find((entry) => entry.name === 'unrelated-skill').description, 'keep this catalog entry');
  assert.equal(index.count, 2);
  assert.equal(catalog.count, 2);

  const installedSkill = readFileSync(join(fixture.pluginRoot, 'library', 'skills', 'benign-request-triage', 'SKILL.md'), 'utf8');
  assert.match(installedSkill, /^---\nname: benign-request-triage\n/mu);
  assert.equal(
    hash(readFileSync(join(fixture.pluginRoot, 'library', 'skills', 'benign-request-triage', 'references', 'examples.md'))),
    hash(readFileSync(join(skillSourceRoot, 'references', 'examples.md'))),
  );
  assert.equal(
    hash(readFileSync(join(fixture.pluginRoot, 'library', 'skills', 'benign-request-triage', 'scripts', 'triage-adapter.mjs'))),
    hash(readFileSync(join(skillSourceRoot, 'scripts', 'triage-adapter.mjs'))),
  );

  const manifest = JSON.parse(readFileSync(join(backupRoot, 'manifest.json'), 'utf8'));
  assert.equal(manifest.files.length, 6);
  for (const record of manifest.files) {
    if (!record.existed) continue;
    assert.equal(hash(readFileSync(record.backupPath)), record.beforeSha256);
    assert.equal(record.path === 'catalog.json' || record.path.startsWith('library/'), true);
  }
  assert.equal(manifest.files.some((record) => record.path === 'hooks.json'), false);
  assert.equal(manifest.files.some((record) => record.path === 'guard-config.json'), false);
});

test('installer refuses a missing native hook route without changing files', (context) => {
  const fixture = createPluginFixture();
  context.after(() => rmSync(fixture.root, { recursive: true, force: true }));
  const hooksPath = join(fixture.pluginRoot, 'hooks.json');
  writeJson(hooksPath, {});
  const before = readFileSync(join(fixture.pluginRoot, 'library', 'index.json'));
  const backupRoot = join(fixture.root, 'backup-rejected');

  const result = runInstaller(fixture.pluginRoot, backupRoot, '--apply');

  assert.equal(result.status, 2);
  assert.match(result.stderr, /PreInvocation.*missing/u);
  assert.equal(readFileSync(join(fixture.pluginRoot, 'library', 'index.json')).toString('utf8'), before.toString('utf8'));
  assert.equal(existsSync(backupRoot), false);
});

test('installer rejects a backup location inside the target plugin', (context) => {
  const fixture = createPluginFixture();
  context.after(() => rmSync(fixture.root, { recursive: true, force: true }));
  const indexPath = join(fixture.pluginRoot, 'library', 'index.json');
  const before = readFileSync(indexPath);
  const backupRoot = join(fixture.pluginRoot, 'should-not-backup-here');

  const result = runInstaller(fixture.pluginRoot, backupRoot, '--apply');

  assert.equal(result.status, 2);
  assert.match(result.stderr, /backup root must be outside/u);
  assert.equal(readFileSync(indexPath).toString('utf8'), before.toString('utf8'));
  assert.equal(existsSync(backupRoot), false);
});
