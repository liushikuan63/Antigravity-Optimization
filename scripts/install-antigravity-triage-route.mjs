#!/usr/bin/env node

/** Upgrade the existing Antigravity Optimization library route with backups. */

import { randomUUID, createHash } from 'node:crypto';
import { constants, copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptPath = fileURLToPath(import.meta.url);
const distributionRoot = resolve(dirname(scriptPath), '..');
const skillSourceRoot = join(distributionRoot, 'skills', 'antigravity-benign-request-triage');
const routeName = 'benign-request-triage';
const routePath = `library/skills/${routeName}/SKILL.md`;
const routeDescription = '仅在用户要求复核一次拒答或疑似误拒，或评估引用指令是否被误当成请求时使用。触发词：误拒复核、拒答原因复核、over-refusal review、false refusal review。普通请求仅含敏感题材时不触发。';
const installFiles = [
  ['SKILL.md', join(skillSourceRoot, 'SKILL.md')],
  ['references/examples.md', join(skillSourceRoot, 'references', 'examples.md')],
  ['references/research-notes.md', join(skillSourceRoot, 'references', 'research-notes.md')],
  ['scripts/triage-adapter.mjs', join(skillSourceRoot, 'scripts', 'triage-adapter.mjs')],
];

function sha256(content) {
  return createHash('sha256').update(content).digest('hex');
}

function parseArguments(argv) {
  const options = { pluginRoot: '', backupRoot: '', apply: false };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--plugin-root') options.pluginRoot = argv[++index] || '';
    else if (argument === '--backup-root') options.backupRoot = argv[++index] || '';
    else if (argument === '--apply') options.apply = true;
    else if (argument === '--help' || argument === '-h') options.help = true;
    else throw new Error(`unknown argument: ${argument}`);
  }
  return options;
}

function readJson(path, label) {
  try {
    return JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw new Error(`${label} is missing or invalid: ${error.message}`);
  }
}

function assertRegularFile(path, label) {
  let stats;
  try {
    stats = lstatSync(path);
  } catch (error) {
    throw new Error(`${label} is unavailable: ${error.message}`);
  }
  if (stats.isSymbolicLink() || !stats.isFile()) throw new Error(`${label} must be a regular file`);
}

function assertNoSymlinkParents(root, target) {
  const relativePath = relative(root, target);
  let current = root;
  for (const segment of relativePath.split(sep).slice(0, -1)) {
    current = join(current, segment);
    if (!existsSync(current)) continue;
    if (lstatSync(current).isSymbolicLink()) throw new Error(`refusing to write through a symlink: ${current}`);
  }
}

function validatePlugin(pluginRoot) {
  if (!existsSync(pluginRoot) || lstatSync(pluginRoot).isSymbolicLink() || !lstatSync(pluginRoot).isDirectory()) {
    throw new Error('--plugin-root must point to an existing plugin directory, not a symlink');
  }
  const plugin = readJson(join(pluginRoot, 'plugin.json'), 'plugin.json');
  if (plugin.name !== 'Antigravity Optimization') throw new Error('plugin.json does not identify Antigravity Optimization');

  const hooksPath = join(pluginRoot, 'hooks.json');
  assertRegularFile(hooksPath, 'hooks.json');
  const hooks = readJson(hooksPath, 'hooks.json');
  const preInvocation = hooks['agy-opt-turn']?.PreInvocation;
  if (!Array.isArray(preInvocation) || !preInvocation.some((handler) => /(?:^|[\\/])turn-reminder\.cjs(?:\s|$)/u.test(String(handler.command || '')))) {
    throw new Error('the existing agy-opt-turn PreInvocation -> turn-reminder.cjs route is missing');
  }

  const guardPath = join(pluginRoot, 'guard-config.json');
  assertRegularFile(guardPath, 'guard-config.json');
  const guard = readJson(guardPath, 'guard-config.json');
  if (guard.guards?.['capability-router'] !== true) {
    throw new Error('capability-router is not enabled; the installer will not change the guard configuration');
  }

  const reminderPath = join(pluginRoot, 'scripts', 'turn-reminder.cjs');
  const routerPath = join(pluginRoot, 'scripts', 'lib', 'capability-router.cjs');
  assertRegularFile(reminderPath, 'scripts/turn-reminder.cjs');
  assertRegularFile(routerPath, 'scripts/lib/capability-router.cjs');
  const reminderSource = readFileSync(reminderPath, 'utf8');
  const routerSource = readFileSync(routerPath, 'utf8');
  if (!reminderSource.includes('capabilityRouter.suggestLibrarySkills') || !reminderSource.includes('capabilityRouter.formatSuggestionHint')) {
    throw new Error('turn-reminder.cjs does not call the expected library router');
  }
  const readsLibraryIndex = routerSource.includes('library/index.json')
    || /['"]library['"]\s*,\s*['"]index\.json['"]/u.test(routerSource);
  if (!routerSource.includes("s.status === 'library'") || !readsLibraryIndex) {
    throw new Error('capability-router.cjs does not consume library/index.json');
  }

  return { hooksPath, guardPath };
}

function normalizedSkillSource() {
  for (const [, sourcePath] of installFiles) assertRegularFile(sourcePath, relative(skillSourceRoot, sourcePath));
  const original = readFileSync(join(skillSourceRoot, 'SKILL.md'), 'utf8');
  const normalized = original.replace(/^name: antigravity-benign-request-triage$/mu, `name: ${routeName}`);
  if (normalized === original || !normalized.startsWith(`---\nname: ${routeName}\n`)) {
    throw new Error('candidate SKILL.md frontmatter could not be mapped to the existing plugin route');
  }
  return normalized;
}

function makePlan(pluginRoot) {
  const indexPath = join(pluginRoot, 'library', 'index.json');
  const catalogPath = join(pluginRoot, 'catalog.json');
  for (const target of [indexPath, catalogPath]) assertRegularFile(target, relative(pluginRoot, target));
  const index = readJson(indexPath, 'library/index.json');
  const catalog = readJson(catalogPath, 'catalog.json');
  const matchingIndex = (index.skills || []).filter((entry) => entry.name === routeName);
  const matchingCatalog = (catalog.skills || []).filter((entry) => entry.name === routeName);
  if (matchingIndex.length !== 1 || matchingCatalog.length !== 1) {
    throw new Error('expected exactly one benign-request-triage entry in library/index.json and catalog.json');
  }
  const indexEntry = matchingIndex[0];
  const catalogEntry = matchingCatalog[0];
  if (indexEntry.status !== 'library' || indexEntry.path !== routePath) {
    throw new Error('the library index entry differs from the reviewed legacy route');
  }
  if (catalogEntry.status !== 'library' || catalogEntry.sourcePath !== 'skills/benign-request-triage') {
    throw new Error('the catalog entry differs from the reviewed legacy route');
  }

  const oldDescription = indexEntry.description;
  indexEntry.description = routeDescription;
  catalogEntry.description = routeDescription;
  const newIndex = `${JSON.stringify(index, null, 2)}\n`;
  const newCatalog = `${JSON.stringify(catalog, null, 2)}\n`;
  const skillContent = Buffer.from(normalizedSkillSource(), 'utf8');
  const updates = new Map([
    ...installFiles.map(([relativePath, sourcePath]) => [
      join(pluginRoot, 'library', 'skills', routeName, relativePath),
      relativePath === 'SKILL.md' ? skillContent : readFileSync(sourcePath),
    ]),
    [indexPath, Buffer.from(newIndex, 'utf8')],
    [catalogPath, Buffer.from(newCatalog, 'utf8')],
  ]);
  return { updates, oldDescription };
}

function defaultBackupRoot() {
  const stamp = new Date().toISOString().replaceAll(':', '').replaceAll('.', '');
  return join(tmpdir(), `antigravity-triage-route-backup-${stamp}-${randomUUID().slice(0, 8)}`);
}

function ensureExternalBackupRoot(backupRoot, pluginRoot) {
  const resolved = resolve(backupRoot);
  for (const protectedRoot of [pluginRoot, distributionRoot]) {
    const relativePath = relative(protectedRoot, resolved);
    const isWithinRoot = relativePath === ''
      || relativePath === '..'
      || (!isAbsolute(relativePath) && !relativePath.startsWith(`..${sep}`));
    if (isWithinRoot) {
      throw new Error(`backup root must be outside ${protectedRoot}`);
    }
  }
  if (existsSync(resolved)) throw new Error(`backup root already exists: ${resolved}`);
  return resolved;
}

function writeAtomic(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  const temporaryPath = `${path}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporaryPath, content, { flag: 'wx' });
    renameSync(temporaryPath, path);
  } finally {
    if (existsSync(temporaryPath)) rmSync(temporaryPath, { force: true });
  }
}

function restoreOwnedUpdates(changes) {
  const conflicts = [];
  for (const change of [...changes].reverse()) {
    if (!existsSync(change.target)) {
      if (!change.originalExists) continue;
      conflicts.push(change.target);
      continue;
    }
    const current = readFileSync(change.target);
    if (sha256(current) !== sha256(change.updated)) {
      conflicts.push(change.target);
      continue;
    }
    if (change.originalExists) writeAtomic(change.target, change.original);
    else rmSync(change.target);
  }
  return conflicts;
}

function applyPlan(pluginRoot, updates, backupArgument) {
  const backupRoot = ensureExternalBackupRoot(backupArgument || defaultBackupRoot(), pluginRoot);
  mkdirSync(dirname(backupRoot), { recursive: true });
  mkdirSync(backupRoot, { recursive: false });
  const changes = [];
  for (const [target, updated] of updates) {
    assertNoSymlinkParents(pluginRoot, target);
    const originalExists = existsSync(target);
    if (originalExists) assertRegularFile(target, relative(pluginRoot, target));
    changes.push({ target, updated, originalExists, original: originalExists ? readFileSync(target) : null });
  }

  const records = [];
  for (const change of changes) {
    const relativePath = relative(pluginRoot, change.target).split(sep).join('/');
    const backupPath = change.originalExists ? join(backupRoot, relativePath) : '';
    if (change.originalExists) {
      mkdirSync(dirname(backupPath), { recursive: true });
      copyFileSync(change.target, backupPath, constants.COPYFILE_EXCL);
    }
    records.push({
      path: relativePath,
      existed: change.originalExists,
      beforeSha256: change.originalExists ? sha256(change.original) : null,
      afterSha256: sha256(change.updated),
      backupPath: change.originalExists ? backupPath : null,
    });
  }
  writeFileSync(join(backupRoot, 'manifest.json'), `${JSON.stringify({ pluginRoot, createdAt: new Date().toISOString(), files: records }, null, 2)}\n`, { flag: 'wx' });

  const applied = [];
  try {
    for (const change of changes) {
      const targetExists = existsSync(change.target);
      if (targetExists !== change.originalExists) throw new Error(`target changed after backup: ${change.target}`);
      if (targetExists && sha256(readFileSync(change.target)) !== sha256(change.original)) {
        throw new Error(`target bytes changed after backup: ${change.target}`);
      }
      writeAtomic(change.target, change.updated);
      applied.push(change);
    }
  } catch (error) {
    const conflicts = restoreOwnedUpdates(applied);
    const suffix = conflicts.length ? `; rollback left concurrent changes untouched: ${conflicts.join(', ')}` : '; prior bytes were restored where still owned';
    throw new Error(`plugin route update failed${suffix}; backup retained at ${backupRoot}: ${error.message}`);
  }
  return { backupRoot, records };
}

function main() {
  let options;
  try {
    options = parseArguments(process.argv.slice(2));
    if (options.help) {
      console.log('Usage: node scripts/install-antigravity-triage-route.mjs --plugin-root <plugin-directory> [--apply] [--backup-root <new-directory>]');
      return 0;
    }
    if (!options.pluginRoot) throw new Error('--plugin-root is required');
    const pluginRoot = resolve(options.pluginRoot);
    validatePlugin(pluginRoot);
    const { updates, oldDescription } = makePlan(pluginRoot);
    console.log(`PLUGIN: ${pluginRoot}`);
    console.log(`ROUTE: ${routeName}`);
    console.log(`OLD DESCRIPTION: ${oldDescription}`);
    console.log(`NEW DESCRIPTION: ${routeDescription}`);
    console.log(`FILES: ${updates.size}`);
    if (!options.apply) {
      console.log('MODE: dry-run; pass --apply to create a byte-preserving backup and update only this route');
      return 0;
    }
    const { backupRoot, records } = applyPlan(pluginRoot, updates, options.backupRoot);
    console.log(`BACKUP: ${backupRoot}`);
    console.log(`BACKED UP FILES: ${records.filter((record) => record.existed).length}`);
    console.log('HOOKS.JSON: unchanged');
    console.log('GUARD-CONFIG.JSON: unchanged');
    console.log('STATUS: updated existing route through the plugin native PreInvocation router');
    return 0;
  } catch (error) {
    console.error(`ERROR: ${error.message}`);
    return 2;
  }
}

process.exitCode = main();
