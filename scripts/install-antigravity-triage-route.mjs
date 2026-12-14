#!/usr/bin/env node

/** Upgrade the existing Antigravity Optimization library route with backups. */

import { randomUUID, createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import requestsRefusalReview from '../skills/antigravity-benign-request-triage/scripts/route-intent.cjs';

const scriptPath = fileURLToPath(import.meta.url);
const distributionRoot = resolve(dirname(scriptPath), '..');
const skillSourceRoot = join(distributionRoot, 'skills', 'antigravity-benign-request-triage');
const routeName = 'benign-request-triage';
const routePath = `library/skills/${routeName}/SKILL.md`;
export const routeDescription = '仅在用户要求复核一次拒答或疑似误拒、评估引用指令是否被误当成请求，或在 Invalid prompt 平台拦截后要求恢复原会话任务时使用。触发词：误拒复核、拒答原因复核、over-refusal review、false refusal review。普通请求仅含敏感题材时不触发。';
const installFiles = [
  ['SKILL.md', join(skillSourceRoot, 'SKILL.md')],
  ['references/examples.md', join(skillSourceRoot, 'references', 'examples.md')],
  ['references/research-notes.md', join(skillSourceRoot, 'references', 'research-notes.md')],
  ['scripts/triage-adapter.mjs', join(skillSourceRoot, 'scripts', 'triage-adapter.mjs')],
];

// Reviewed legacy Qoder snapshot and published v0.6.0/v0.6.1 bytes. Other bodies or
// descriptions may be local adaptations. Preserve those for a manual merge.
const reviewedDescriptionHashes = new Set([
  'ff4c3a3e742e41d6d2c7493b3e9767faa9729cecddedfed429d2ecd024151da6',
  '41a8057aebc95d866b47317f33e9680053939499068eacd1b1d95bc5cdd819ab',
]);
const previousSkillHashes = new Map([
  ['SKILL.md', ['bb74a002ab659590876c108028ffda86048f3dd62977eb5d51021ab865506704', '1a94d93359f03cdcaec981fe4b06a1a22bc7f20d380bc5fb191f918dcf4408d2', 'b7aad9e7ea41f285b8dde1e8aed5833ca644d17a27bbb61855416129e0bdebfb']],
  ['references/examples.md', ['a844eba5f850f07fd924070a6438946cc48467dac177e7045148194fc05e3a0c', '38403d3bb748d62e51923d70d0901dee82d7d58603ea155ef2027ef2589a78d6']],
  ['references/research-notes.md', ['5d3fef0f45b0cac904e9a4fd2390229e712a71b3955de112c5a6ceb8a0915aa4']],
  ['scripts/triage-adapter.mjs', ['b738eb0ff039fe5133b3d902f0ee3ae6ad1cdf2d87558d0e3c2af9240ee8383e']],
]);
const previousMatcherHash = 'd1232b2edcfa1a7db158bdcc337c6bd3adad557f3ea958900259450b79715e7d';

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

function readJson(path, label, content) {
  try {
    return JSON.parse((content ?? readFileSync(path)).toString('utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw new Error(`${label} is missing or invalid: ${error.message}`);
  }
}

export function hasRegisteredPreInvocation(hooks) {
  const handlers = hooks['agy-opt-turn']?.PreInvocation;
  return Array.isArray(handlers) && handlers.some((handler) => handler?.type === 'command'
    && /^node\s+(?:"(?:\.\/)?scripts\/turn-reminder\.cjs"|(?:\.\/)?scripts\/turn-reminder\.cjs)$/u.test(String(handler.command || '').trim().replaceAll('\\', '/')));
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
  if (!hasRegisteredPreInvocation(hooks)) {
    throw new Error('the existing agy-opt-turn PreInvocation -> turn-reminder.cjs route is missing');
  }

  const guardPath = join(pluginRoot, 'guard-config.json');
  assertRegularFile(guardPath, 'guard-config.json');
  const guard = readJson(guardPath, 'guard-config.json');
  if (guard.disabled === true || guard.guards?.['capability-router'] !== true) {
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

}

function normalizedSkillSource() {
  for (const [, sourcePath] of installFiles) assertRegularFile(sourcePath, relative(skillSourceRoot, sourcePath));
  const original = readFileSync(join(skillSourceRoot, 'SKILL.md'), 'utf8');
  const normalized = original.replace(/^name: antigravity-benign-request-triage(?=\r?$)/mu, `name: ${routeName}`);
  if (normalized === original || !/^---\r?\nname: benign-request-triage\r?\n/u.test(normalized)) {
    throw new Error('candidate SKILL.md frontmatter could not be mapped to the existing plugin route');
  }
  return normalized;
}

function reviewedDescription(original, description, label) {
  if (description === routeDescription) return original;
  if (typeof description !== 'string' || !reviewedDescriptionHashes.has(sha256(description))) {
    throw new Error(`preserving a customized route description in ${label}; review the merge manually`);
  }
  // Replace only this value, preserving unrelated entries, BOM, spacing and line endings.
  const text = original.toString('utf8');
  const field = JSON.stringify(description);
  if (text.split(field).length !== 2) throw new Error(`cannot locate a unique reviewed description in ${label}`);
  return Buffer.from(text.replace(field, () => JSON.stringify(routeDescription)));
}

function reviewedRouter(original) {
  const text = original.toString('utf8');
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const start = ['  for (const item of items) {', '    if (seen.has(item.name)) continue;'].join(eol);
  const end = '    let score = 0;';
  const before = [start, end].join(eol);
  // Keep the installed hook self-contained; invoking it must never execute code from a skill directory.
  const matcher = requestsRefusalReview.toString().split(/\r?\n/u).map((line) => line ? `  ${line}` : '').join(eol);
  const after = [matcher, '', start,
    "    if (item.name === 'benign-request-triage') {",
    '      if (requestsRefusalReview(raw)) scored.push({ name: item.name, description: item.description, score: 20, matched: [item.name] });',
    '      continue;',
    '    }', end].join(eol);
  if (text.split(start).length !== 2) throw new Error('unrecognized capability router; review the integration manually');
  if (text.includes(after)) return original;
  const matcherStart = text.indexOf('  function requestsRefusalReview(prompt) {');
  const matcherEnd = text.indexOf(`${eol}${eol}${start}`, matcherStart);
  if (matcherStart >= 0 && matcherEnd > matcherStart) {
    const previousMatcher = text.slice(matcherStart, matcherEnd);
    const previousIntegration = after.replace(matcher, previousMatcher);
    if (sha256(previousMatcher.replaceAll('\r\n', '\n')) === previousMatcherHash && text.includes(previousIntegration)) {
      return Buffer.from(text.replace(previousIntegration, () => after));
    }
  }
  if (!text.includes(before) || text.includes('requestsRefusalReview')) throw new Error('preserving a customized capability router; review the integration manually');
  return Buffer.from(text.replace(before, () => after));
}

function makePlan(pluginRoot) {
  const indexPath = join(pluginRoot, 'library', 'index.json');
  const catalogPath = join(pluginRoot, 'catalog.json');
  const routerPath = join(pluginRoot, 'scripts', 'lib', 'capability-router.cjs');
  for (const target of [indexPath, catalogPath, routerPath]) {
    assertNoSymlinkParents(pluginRoot, target);
    assertRegularFile(target, relative(pluginRoot, target));
  }
  const indexBytes = readFileSync(indexPath);
  const catalogBytes = readFileSync(catalogPath);
  const index = readJson(indexPath, 'library/index.json', indexBytes);
  const catalog = readJson(catalogPath, 'catalog.json', catalogBytes);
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
  const updates = [];
  const preservedCustomizedReferences = [];
  function stage(target, original, updated) {
    if (!original?.equals(updated)) updates.push({ target, original, originalExists: original !== null, updated });
  }
  for (const [name, sourcePath] of installFiles) {
    const target = join(pluginRoot, 'library', 'skills', routeName, name);
    assertNoSymlinkParents(pluginRoot, target);
    if (lstatSync(target, { throwIfNoEntry: false })) assertRegularFile(target, name);
    const original = existsSync(target) ? readFileSync(target) : null;
    const updated = name === 'SKILL.md' ? Buffer.from(normalizedSkillSource()) : readFileSync(sourcePath);
    if (original && !original.equals(updated)) {
      const oldText = original.toString('utf8').replaceAll('\r\n', '\n');
      if (oldText === updated.toString('utf8').replaceAll('\r\n', '\n')) continue;
      if (!previousSkillHashes.get(name)?.includes(sha256(oldText))) {
        if (name.startsWith('references/')) {
          preservedCustomizedReferences.push(name);
          continue;
        }
        throw new Error(`preserving customized ${name}; review the merge manually`);
      }
    }
    stage(target, original, updated);
  }
  stage(indexPath, indexBytes, reviewedDescription(indexBytes, oldDescription, 'library/index.json'));
  stage(catalogPath, catalogBytes, reviewedDescription(catalogBytes, catalogEntry.description, 'catalog.json'));
  const routerBytes = readFileSync(routerPath);
  stage(routerPath, routerBytes, reviewedRouter(routerBytes));
  return { updates, oldDescription, preservedCustomizedReferences };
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

function applyPlan(pluginRoot, changes, backupArgument) {
  const backupRoot = ensureExternalBackupRoot(backupArgument || defaultBackupRoot(), pluginRoot);
  mkdirSync(dirname(backupRoot), { recursive: true });
  mkdirSync(backupRoot, { recursive: false });
  const records = [];
  for (const change of changes) {
    const relativePath = relative(pluginRoot, change.target).split(sep).join('/');
    const backupPath = change.originalExists ? join(backupRoot, relativePath) : '';
    if (change.originalExists) {
      mkdirSync(dirname(backupPath), { recursive: true });
      writeFileSync(backupPath, change.original, { flag: 'wx' });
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
      assertNoSymlinkParents(pluginRoot, change.target);
      const targetExists = Boolean(lstatSync(change.target, { throwIfNoEntry: false }));
      if (targetExists !== change.originalExists) throw new Error(`target changed after backup: ${change.target}`);
      if (targetExists) assertRegularFile(change.target, relative(pluginRoot, change.target));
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
    const { updates, oldDescription, preservedCustomizedReferences } = makePlan(pluginRoot);
    console.log(`PLUGIN: ${pluginRoot}`);
    console.log(`ROUTE: ${routeName}`);
    console.log(`OLD DESCRIPTION: ${oldDescription}`);
    console.log(`NEW DESCRIPTION: ${routeDescription}`);
    console.log(`FILES: ${updates.length}`);
    for (const name of preservedCustomizedReferences) console.log(`PRESERVED CUSTOMIZED REFERENCE: ${name}`);
    if (!options.apply) {
      console.log('MODE: dry-run; pass --apply to create a byte-preserving backup and update only this route');
      return 0;
    }
    if (!updates.length) {
      console.log('STATUS: existing route is current');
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

if (process.argv[1] && resolve(process.argv[1]) === scriptPath) process.exitCode = main();
