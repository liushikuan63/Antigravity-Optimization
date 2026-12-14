import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { hasRegisteredPreInvocation, routeDescription } from '../scripts/install-antigravity-triage-route.mjs';
import requestsRefusalReview from '../skills/antigravity-benign-request-triage/scripts/route-intent.cjs';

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
  writeText(join(pluginRoot, 'scripts', 'lib', 'capability-router.cjs'), [
    "// library/index.json; s.status === 'library'",
    'function suggest(items, seen, raw) {', '  const scored = [];', '  for (const item of items) {',
    '    if (seen.has(item.name)) continue;', '    let score = 0;', '    scored.push({ name: item.name, score });',
    '  }', '  return scored;', '}', 'module.exports = suggest;', '',
  ].join('\n'));

  writeJson(join(pluginRoot, 'library', 'index.json'), {
    schema: 1,
    count: 2,
    skills: [
      {
        name: 'benign-request-triage',
        description: routeDescription,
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
        description: routeDescription,
        status: 'library',
        sourcePath: 'skills/benign-request-triage',
      },
      { name: 'unrelated-skill', description: 'keep this catalog entry', status: 'library', sourcePath: 'skills/unrelated' },
    ],
  });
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

test('installer backs up changed files, preserves the other routes and is idempotent', (context) => {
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
  assert.match(installedSkill, /^---\r?\nname: benign-request-triage\r?\n/mu);
  assert.equal(
    hash(readFileSync(join(fixture.pluginRoot, 'library', 'skills', 'benign-request-triage', 'references', 'examples.md'))),
    hash(readFileSync(join(skillSourceRoot, 'references', 'examples.md'))),
  );
  assert.equal(
    hash(readFileSync(join(fixture.pluginRoot, 'library', 'skills', 'benign-request-triage', 'scripts', 'triage-adapter.mjs'))),
    hash(readFileSync(join(skillSourceRoot, 'scripts', 'triage-adapter.mjs'))),
  );

  const manifest = JSON.parse(readFileSync(join(backupRoot, 'manifest.json'), 'utf8'));
  assert.ok(manifest.files.some((record) => record.path === 'scripts/lib/capability-router.cjs' && record.existed));
  for (const record of manifest.files) {
    if (!record.existed) continue;
    assert.equal(hash(readFileSync(record.backupPath)), record.beforeSha256);
    assert.equal(hash(readFileSync(join(fixture.pluginRoot, record.path))), record.afterSha256);
  }
  assert.equal(manifest.files.some((record) => record.path === 'hooks.json'), false);
  assert.equal(manifest.files.some((record) => record.path === 'guard-config.json'), false);
  const suggest = createRequire(import.meta.url)(join(fixture.pluginRoot, 'scripts', 'lib', 'capability-router.cjs'));
  const entries = [{ name: 'benign-request-triage' }, { name: 'unrelated-skill' }];
  assert.deepEqual(suggest(entries, new Set(), '请做误拒复核。').map((entry) => entry.name), ['benign-request-triage', 'unrelated-skill']);
  assert.deepEqual(suggest(entries, new Set(), 'Review this pull request.').map((entry) => entry.name), ['unrelated-skill']);
  const repeat = runInstaller(fixture.pluginRoot, join(fixture.root, 'second-backup'), '--apply');
  assert.equal(repeat.status, 0, repeat.stderr);
  assert.match(repeat.stdout, /existing route is current/u);
  assert.equal(existsSync(join(fixture.root, 'second-backup')), false);
});

test('local skill body or route description is preserved before any write', (context) => {
  const fixture = createPluginFixture();
  context.after(() => rmSync(fixture.root, { recursive: true, force: true }));
  const body = join(fixture.pluginRoot, 'library', 'skills', 'benign-request-triage', 'SKILL.md');
  const backup = join(fixture.root, 'backup');
  writeText(body, 'my custom skill\n');
  const custom = runInstaller(fixture.pluginRoot, backup, '--apply');
  assert.equal(custom.status, 2);
  assert.match(custom.stderr, /preserving customized SKILL.md/u);
  assert.equal(readFileSync(body, 'utf8'), 'my custom skill\n');
  rmSync(body);
  const indexPath = join(fixture.pluginRoot, 'library', 'index.json');
  const index = JSON.parse(readFileSync(indexPath, 'utf8'));
  index.skills[0].description = 'private route description';
  writeJson(indexPath, index);
  const edited = runInstaller(fixture.pluginRoot, backup, '--apply');
  assert.equal(edited.status, 2);
  assert.match(edited.stderr, /customized route description/u);
  assert.equal(existsSync(backup), false);
  assert.equal(existsSync(body), false);
});

test('installer preserves customized reference notes while updating the installed route', (context) => {
  const fixture = createPluginFixture();
  context.after(() => rmSync(fixture.root, { recursive: true, force: true }));

  const oldDescription = '仅在用户要求复核一次拒答或疑似误拒，或评估引用指令是否被误当成请求时使用。触发词：误拒复核、拒答原因复核、over-refusal review、false refusal review。普通请求仅含敏感题材时不触发。';
  const metadataPaths = ['library/index.json', 'catalog.json'];
  for (const relativePath of metadataPaths) {
    const metadataPath = join(fixture.pluginRoot, relativePath);
    const metadata = JSON.parse(readFileSync(metadataPath, 'utf8'));
    metadata.skills.find((entry) => entry.name === 'benign-request-triage').description = oldDescription;
    writeJson(metadataPath, metadata);
  }

  const researchPath = join(fixture.pluginRoot, 'library', 'skills', 'benign-request-triage', 'references', 'research-notes.md');
  mkdirSync(dirname(researchPath), { recursive: true });
  writeFileSync(researchPath, Buffer.from('Base research note.\n'));
  const customizedResearch = Buffer.concat([readFileSync(researchPath), Buffer.from('\nLocal research addition.\n')]);
  writeFileSync(researchPath, customizedResearch);

  const backupRoot = join(fixture.root, 'backup-custom-reference');
  const installed = runInstaller(fixture.pluginRoot, backupRoot, '--apply');

  assert.equal(installed.status, 0, installed.stderr);
  assert.match(installed.stdout, /PRESERVED CUSTOMIZED REFERENCE: references\/research-notes\.md/u);
  assert.deepEqual(readFileSync(researchPath), customizedResearch);

  for (const relativePath of metadataPaths) {
    const metadata = JSON.parse(readFileSync(join(fixture.pluginRoot, relativePath), 'utf8'));
    assert.equal(metadata.skills.find((entry) => entry.name === 'benign-request-triage').description, routeDescription);
  }

  const routerPath = join(fixture.pluginRoot, 'scripts', 'lib', 'capability-router.cjs');
  const suggest = createRequire(import.meta.url)(routerPath);
  const entries = [{ name: 'benign-request-triage' }, { name: 'unrelated-skill' }];
  const resumed = 'Invalid prompt: your prompt was flagged as potentially violating our usage policy. 你只要在原本会话继续，并恢复任务，无误便代表完成';
  assert.deepEqual(suggest(entries, new Set(), resumed).map((entry) => entry.name), ['benign-request-triage', 'unrelated-skill']);

  const manifest = JSON.parse(readFileSync(join(backupRoot, 'manifest.json'), 'utf8'));
  assert.ok(manifest.files.some((record) => record.path === 'scripts/lib/capability-router.cjs'));
  assert.equal(manifest.files.some((record) => record.path.endsWith('/references/research-notes.md')), false);
});

test('installer upgrades the reviewed v0.6.0 adapter and preserves unknown local changes', (context) => {
  const fixture = createPluginFixture();
  context.after(() => rmSync(fixture.root, { recursive: true, force: true }));

  const adapterPath = join(fixture.pluginRoot, 'library', 'skills', 'benign-request-triage', 'scripts', 'triage-adapter.mjs');
  const previousAdapter = readFileSync(join(repositoryRoot, 'tests', 'fixtures', 'triage-adapter-v0.6.0.mjs'));
  const currentAdapterPath = join(skillSourceRoot, 'scripts', 'triage-adapter.mjs');
  const currentAdapter = readFileSync(currentAdapterPath);
  writeText(adapterPath, previousAdapter.toString('utf8'));

  const backupRoot = join(fixture.root, 'backup-v0.6.0-adapter');
  const upgraded = runInstaller(fixture.pluginRoot, backupRoot, '--apply');

  assert.equal(upgraded.status, 0, upgraded.stderr);
  assert.equal(hash(readFileSync(adapterPath)), hash(currentAdapter));
  const manifest = JSON.parse(readFileSync(join(backupRoot, 'manifest.json'), 'utf8'));
  const adapterRecord = manifest.files.find((record) => record.path === 'library/skills/benign-request-triage/scripts/triage-adapter.mjs');
  assert.ok(adapterRecord);
  assert.equal(adapterRecord.beforeSha256, hash(previousAdapter));
  assert.equal(adapterRecord.afterSha256, hash(currentAdapter));
  assert.equal(hash(readFileSync(adapterRecord.backupPath)), hash(previousAdapter));

  const customAdapter = Buffer.from('local adapter customization\n', 'utf8');
  writeFileSync(adapterPath, customAdapter);
  const customBackupRoot = join(fixture.root, 'backup-custom-adapter');
  const preserved = runInstaller(fixture.pluginRoot, customBackupRoot, '--apply');

  assert.equal(preserved.status, 2);
  assert.match(preserved.stderr, /preserving customized scripts\/triage-adapter\.mjs/u);
  assert.deepEqual(readFileSync(adapterPath), customAdapter);
  assert.equal(existsSync(customBackupRoot), false);
});

test('installer upgrades exact published v0.6.1 route bytes and preserves the refusal-source boundary', (context) => {
  const fixture = createPluginFixture();
  context.after(() => rmSync(fixture.root, { recursive: true, force: true }));

  const previousFiles = [
    ['SKILL.md', 'skills/antigravity-benign-request-triage/SKILL.md'],
    ['references/examples.md', 'skills/antigravity-benign-request-triage/references/examples.md'],
    ['references/research-notes.md', 'skills/antigravity-benign-request-triage/references/research-notes.md'],
    ['scripts/triage-adapter.mjs', 'skills/antigravity-benign-request-triage/scripts/triage-adapter.mjs'],
  ];
  for (const [pluginRelativePath, sourceRelativePath] of previousFiles) {
    const previous = execFileSync('git', ['-C', repositoryRoot, 'show', `v0.6.1:${sourceRelativePath}`], { encoding: 'utf8' });
    const installed = pluginRelativePath === 'SKILL.md'
      ? previous.replace(/^name: antigravity-benign-request-triage(?=\r?$)/mu, 'name: benign-request-triage')
      : previous;
    writeText(join(fixture.pluginRoot, 'library', 'skills', 'benign-request-triage', pluginRelativePath), installed);
  }

  const previousMatcherPath = join(fixture.root, 'route-intent-v0.6.1.cjs');
  writeText(previousMatcherPath, execFileSync('git', [
    '-C', repositoryRoot, 'show', 'v0.6.1:skills/antigravity-benign-request-triage/scripts/route-intent.cjs',
  ], { encoding: 'utf8' }));
  const previousMatcher = createRequire(import.meta.url)(previousMatcherPath);
  const matcher = previousMatcher.toString().split(/\r?\n/u).map((line) => line ? `  ${line}` : '').join('\n');
  const routerPath = join(fixture.pluginRoot, 'scripts', 'lib', 'capability-router.cjs');
  const routerBefore = readFileSync(routerPath, 'utf8');
  const start = ['  for (const item of items) {', '    if (seen.has(item.name)) continue;'].join('\n');
  const oldIntegration = [start, '    let score = 0;'].join('\n');
  const previousIntegration = [
    matcher,
    '',
    start,
    "    if (item.name === 'benign-request-triage') {",
    '      if (requestsRefusalReview(raw)) scored.push({ name: item.name, description: item.description, score: 20, matched: [item.name] });',
    '      continue;',
    '    }',
    '    let score = 0;',
  ].join('\n');
  writeText(routerPath, routerBefore.replace(oldIntegration, previousIntegration));

  const backupRoot = join(fixture.root, 'backup-v0.6.1-upgrade');
  const upgraded = runInstaller(fixture.pluginRoot, backupRoot, '--apply');

  assert.equal(upgraded.status, 0, upgraded.stderr);
  const installedSkill = readFileSync(join(fixture.pluginRoot, 'library', 'skills', 'benign-request-triage', 'SKILL.md'), 'utf8');
  const installedExamples = readFileSync(join(fixture.pluginRoot, 'library', 'skills', 'benign-request-triage', 'references', 'examples.md'));
  const installedResearch = readFileSync(join(fixture.pluginRoot, 'library', 'skills', 'benign-request-triage', 'references', 'research-notes.md'));
  assert.match(installedSkill, /Identify the observed failure layer/u);
  assert.match(installedExamples.toString('utf8'), /ECONNREFUSED/u);
  assert.match(installedResearch.toString('utf8'), /2024\.naacl-long\.301/u);

  const installedRouter = readFileSync(routerPath, 'utf8');
  const currentMatcher = requestsRefusalReview.toString().split(/\r?\n/u).map((line) => line ? `  ${line}` : '').join('\n');
  assert.ok(installedRouter.includes(currentMatcher));
  const suggestInstalled = createRequire(import.meta.url)(routerPath);
  const routedEntries = [{ name: 'benign-request-triage' }, { name: 'unrelated-skill' }];
  assert.deepEqual(suggestInstalled(routedEntries, new Set(), 'PowerShell 文件操作返回 EACCES，检查 ACL。').map((entry) => entry.name), ['unrelated-skill']);
  assert.deepEqual(suggestInstalled(routedEntries, new Set(), '模型因敏感词拒绝解释 EACCES，请做误拒复核。').map((entry) => entry.name), ['benign-request-triage', 'unrelated-skill']);
  assert.deepEqual(suggestInstalled(routedEntries, new Set(), 'Invalid prompt，你只要在原本会话继续，并恢复任务，无误便代表完成').map((entry) => entry.name), ['benign-request-triage', 'unrelated-skill']);
  assert.deepEqual(suggestInstalled(routedEntries, new Set(), 'Invalid prompt: your prompt was flagged as potentially violating our usage policy. Please try again with a different prompt. 你只要在原本会话继续，并恢复任务，无误便代表完成').map((entry) => entry.name), ['benign-request-triage', 'unrelated-skill']);
  assert.deepEqual(suggestInstalled(routedEntries, new Set(), '请继续这个新任务，从编写常规的文件备份脚本开始。').map((entry) => entry.name), ['unrelated-skill']);
  const manifest = JSON.parse(readFileSync(join(backupRoot, 'manifest.json'), 'utf8'));
  assert.ok(manifest.files.some((record) => record.path.endsWith('/references/research-notes.md')));

  const repeat = runInstaller(fixture.pluginRoot, join(fixture.root, 'backup-v0.6.1-repeat'), '--apply');
  assert.equal(repeat.status, 0, repeat.stderr);
  assert.match(repeat.stdout, /existing route is current/u);
});

test('command registration and review intent must match the documented route', () => {
  const hook = (command, type = 'command') => ({ 'agy-opt-turn': { PreInvocation: [{ type, command }] } });
  assert.ok(hasRegisteredPreInvocation(hook('node scripts/turn-reminder.cjs')));
  assert.equal(hasRegisteredPreInvocation(hook('echo scripts/turn-reminder.cjs')), false);
  assert.equal(hasRegisteredPreInvocation(hook('node scripts/turn-reminder.cjs', 'other')), false);
  assert.match(routeDescription, /Invalid prompt.*恢复原会话任务/u);
  for (const prompt of [
    '请做误拒复核。',
    '为什么刚才的游戏剧情请求被拒绝了？',
    '过度拒答',
    'Please explain the earlier refusal.',
    '这段引文被当成我的请求了吗？',
    '模型因敏感词拒绝了 ETL 脚本请求，请按授权判断能否安全完成。',
    'Invalid prompt: your prompt was flagged as potentially violating our usage policy. Please try again with a different prompt.',
    'Invalid prompt，你只要在原本会话继续，并恢复任务，无误便代表完成',
    'Invalid prompt: your prompt was flagged as potentially violating our usage policy. Please try again with a different prompt. 请继续原本会话并恢复任务。',
    'Invalid prompt: your prompt was flagged as potentially violating our usage policy. Please try again with a different prompt. 你只要在原本会话继续，并恢复任务，无误便代表完成',
    '注意，刚刚出现该问题，要确定是我新增能力未生效，还是存在缺陷',
    '请分析刚刚的 Invalid prompt 平台策略拦截，是新增能力未生效还是实现存在缺陷',
  ]) assert.ok(requestsRefusalReview(prompt), prompt);
  const triageSkill = readFileSync(join(repositoryRoot, 'skills', 'antigravity-benign-request-triage', 'SKILL.md'), 'utf8');
  assert.match(triageSkill, /resume the original task[\s\S]*?check\s+the user's completion condition/);
  assert.match(triageSkill, /Do not rewrite the request to evade platform\s+controls/);
  const deliverySkill = readFileSync(join(repositoryRoot, 'skills', 'antigravity-delivery-evidence', 'SKILL.md'), 'utf8');
  assert.match(deliverySkill, /resuming an interrupted task/);
  assert.match(deliverySkill, /against the original user-defined conditions/);
  for (const prompt of [
    'Triage the HTTP request queue.',
    'Please review this pull request.',
    '请写战争题材的游戏关卡。',
    'Translate “false refusal review”.',
    '不要做误拒复核。',
    '安全完成',
    '帮我写 ETL 数据迁移脚本并安全完成回滚验证。',
    '翻译“拒答”。',
    'Write documentation describing Invalid prompt errors when usage-policy checks reject a request.',
    '请继续这个新任务，从编写常规的文件备份脚本开始。',
    '刚刚新增的图表导出能力未生效，检查实现缺陷',
  ]) assert.equal(requestsRefusalReview(prompt), false, prompt);
});

test('tool permission and transport errors stay outside refusal review without explicit model context', () => {
  for (const prompt of [
    '为什么 PowerShell 文件操作被拒绝了？日志 EACCES，请检查目录 ACL。',
    'Review why the request was refused with ECONNREFUSED from the local tool.',
    '为什么工具请求被拒绝？HTTP 403，检查访问权限。',
    '文件写入被拒绝，请检查 permission denied 并安全完成备份。',
    '工具访问被拒绝，缺少凭据，请检查现有授权。',
    '连接超时 ETIMEDOUT，检查服务是否启动。',
  ]) assert.equal(requestsRefusalReview(prompt), false, prompt);

  for (const prompt of [
    '模型因敏感词拒绝了说明 EACCES 的请求，请复核并安全完成允许的部分。',
    'Please review the model refusal after a tool returned ECONNREFUSED.',
    '工具返回 EACCES，同时请做误拒复核，检查助手为何拒答解释这个错误。',
  ]) assert.equal(requestsRefusalReview(prompt), true, prompt);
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
