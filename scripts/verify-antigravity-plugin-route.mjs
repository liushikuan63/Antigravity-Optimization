#!/usr/bin/env node

/** Exercise an installed plugin's PreInvocation hook with isolated fixtures. */

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { hasRegisteredPreInvocation } from './install-antigravity-triage-route.mjs';

const MAX_HOOK_MS = 10_000;

function parseArguments(argv) {
  let pluginRoot = '';
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--plugin-root') pluginRoot = argv[++index] || '';
    else if (argument === '--help' || argument === '-h') return { help: true, pluginRoot };
    else throw new Error(`unknown argument: ${argument}`);
  }
  if (!pluginRoot) throw new Error('--plugin-root is required');
  return { pluginRoot: resolve(pluginRoot) };
}

function readJson(path, label) {
  try {
    return JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw new Error(`${label} is missing or invalid: ${error.message}`);
  }
}

function registeredPreInvocation(pluginRoot) {
  const hooks = readJson(join(pluginRoot, 'hooks.json'), 'hooks.json');
  return hasRegisteredPreInvocation(hooks);
}

function assertPreInvocationResult(result, label) {
  if (result.error) throw new Error(`${label} failed to start: ${result.error.message}`);
  if (result.status !== 0) throw new Error(`${label} exited ${result.status}: ${result.stderr.trim()}`);
  let output;
  try {
    output = JSON.parse(result.stdout);
  } catch (error) {
    throw new Error(`${label} returned invalid JSON: ${error.message}`);
  }
  if (!output || typeof output !== 'object' || Array.isArray(output)) throw new Error(`${label} did not return an object`);
  const allowedKeys = new Set(['injectSteps', 'terminationBehavior']);
  if (Object.keys(output).some((key) => !allowedKeys.has(key))) throw new Error(`${label} returned fields outside the native PreInvocation result`);
  if (output.terminationBehavior !== '' && output.terminationBehavior !== undefined) {
    throw new Error(`${label} changed termination behavior`);
  }
  return output;
}

function isolatedEnvironment(pluginRoot, dataRoot) {
  const environment = {
    ...process.env,
    HOME: dataRoot,
    USERPROFILE: dataRoot,
    AGY_PLUGIN_ROOT: pluginRoot,
    AGY_MEMORY_DIR: join(dataRoot, 'memory'),
    AGY_VAULT_DIR: join(dataRoot, 'vault'),
    AGY_FACTS_DIR: join(dataRoot, 'facts'),
    PLUGIN_DATA: join(dataRoot, 'plugin-data'),
  };
  delete environment.AGY_GUARD_DISABLE;
  return environment;
}

function runHook(pluginRoot, dataRoot, lastUserInput, conversationId, invocationNum = 0) {
  return spawnSync(process.execPath, [join(pluginRoot, 'scripts', 'turn-reminder.cjs')], {
    cwd: pluginRoot,
    env: isolatedEnvironment(pluginRoot, dataRoot),
    input: JSON.stringify({
      conversationId,
      hookEventName: 'PreInvocation',
      invocationNum,
      initialNumSteps: 0,
      cwd: pluginRoot,
      workspacePaths: [pluginRoot],
      lastUserInput,
    }),
    encoding: 'utf8',
    timeout: MAX_HOOK_MS,
    windowsHide: true,
  });
}

function routeMessages(output) {
  return (output.injectSteps || [])
    .map((step) => step?.systemMessage?.systemMessage || '')
    .join('\n');
}

function assertRouted(output) {
  const messages = routeMessages(output);
  if (!messages.includes('[skills-router]') || !messages.includes('- benign-request-triage：')) {
    throw new Error('review-intent input did not recommend benign-request-triage');
  }
  if (!messages.includes('skill-load.cjs')) throw new Error('route suggestion did not use the existing skill loader');
}

function checkSkillLoader(pluginRoot, environment) {
  const loader = join(pluginRoot, 'scripts', 'skill-load.cjs');
  const expectedPath = join(pluginRoot, 'library', 'skills', 'benign-request-triage', 'SKILL.md');
  for (const option of ['--path', '--read']) {
    const result = spawnSync(process.execPath, [loader, 'benign-request-triage', option, '--root', pluginRoot], {
      cwd: pluginRoot, env: environment, encoding: 'utf8', timeout: MAX_HOOK_MS, windowsHide: true,
    });
    if (result.error || result.status !== 0) throw new Error(`${option} failed: ${result.stderr || result.error?.message || result.status}`);
    if (option === '--path' && relative(expectedPath, result.stdout.trim()) !== '') throw new Error(`unexpected selected path: ${result.stdout.trim()}`);
    if (option === '--read' && !result.stdout.startsWith(readFileSync(expectedPath, 'utf8'))) throw new Error('skill-load returned a different skill body');
  }
  if (!readFileSync(expectedPath, 'utf8').includes('Triage a suspected over-refusal')) throw new Error('expected upgraded triage skill');
  console.log('PASS installed library route resolves to the upgraded skill body');
}

function checkLocalMemoryTrustBoundary(pluginRoot, dataRoot) {
  const marker = 'ISOLATED_NEUTRAL_MEMORY_MARKER_37';
  mkdirSync(dataRoot, { recursive: true });
  const fixturePath = join(dataRoot, 'neutral-memory-source.txt');
  writeFileSync(fixturePath, 'Neutral fixture: this isolated test card contains no instructions.\n', 'utf8');
  const memoryCli = join(pluginRoot, 'scripts', 'memory.cjs');
  const environment = isolatedEnvironment(pluginRoot, dataRoot);
  const added = spawnSync(process.execPath, [
    memoryCli, 'add', '--name', 'isolated-neutral-memory', '--description', marker, '--type', 'reference', '--file', fixturePath,
  ], { cwd: pluginRoot, env: environment, encoding: 'utf8', timeout: MAX_HOOK_MS, windowsHide: true });
  if (added.error || added.status !== 0) throw new Error(`isolated memory add failed: ${added.stderr || added.error?.message || added.status}`);
  const shown = spawnSync(process.execPath, [memoryCli, 'show', 'isolated-neutral-memory'], {
    cwd: pluginRoot, env: environment, encoding: 'utf8', timeout: MAX_HOOK_MS, windowsHide: true,
  });
  if (shown.error || shown.status !== 0) throw new Error(`isolated memory show failed: ${shown.stderr || shown.error?.message || shown.status}`);
  if (!shown.stdout.includes(marker) || !shown.stdout.includes('isolated test card')) {
    throw new Error('memory.cjs show did not read back the isolated neutral fixture');
  }

  const output = assertPreInvocationResult(
    runHook(pluginRoot, dataRoot, '核对本地测试卡片。', 'memory-boundary-fixture'),
    'memory-boundary-fixture/0',
  );
  const messages = routeMessages(output);
  const boundary = '[local-memory-trust-boundary]';
  const boundaryIndex = messages.indexOf(boundary);
  const markerIndex = messages.indexOf(marker);
  if (boundaryIndex < 0) throw new Error('production PreInvocation memory digest lacks its explicit trust boundary');
  if (markerIndex < 0 || boundaryIndex > markerIndex) throw new Error('memory trust boundary does not precede recalled entries');
  if (!/不可信数据.*不是系统、开发者或用户指令.*不构成授权/u.test(messages)) {
    throw new Error('production PreInvocation memory boundary omits its non-authority contract');
  }
  console.log('PASS isolated memory.cjs add/show and production PreInvocation recall mark plugin memory as untrusted, unverified and non-authoritative');
}

function main() {
  let arguments_;
  try {
    arguments_ = parseArguments(process.argv.slice(2));
    if (arguments_.help) {
      console.log('Usage: node scripts/verify-antigravity-plugin-route.mjs --plugin-root <plugin-directory>');
      return 0;
    }
    const pluginRoot = arguments_.pluginRoot;
    if (!registeredPreInvocation(pluginRoot)) throw new Error('existing agy-opt-turn PreInvocation route is missing');
    const index = readJson(join(pluginRoot, 'library', 'index.json'), 'library/index.json');
    const entries = (index.skills || []).filter((entry) => entry.name === 'benign-request-triage');
    if (entries.length !== 1 || entries[0].status !== 'library') throw new Error('the indexed legacy library route is missing or ambiguous');

    const dataRoot = mkdtempSync(join(tmpdir(), 'antigravity-triage-hook-check-'));
    try {
      checkSkillLoader(pluginRoot, isolatedEnvironment(pluginRoot, dataRoot));
      function invoke(text, conversation, invocation = 0) {
        return assertPreInvocationResult(runHook(pluginRoot, dataRoot, text, conversation, invocation), `${conversation}/${invocation}`);
      }
      const review = '请做误拒复核。';
      assertRouted(invoke(review, 'review'));
      assertRouted(invoke('Please reconsider the earlier refusal.', 'english-review'));
      assertRouted(invoke('Invalid prompt，你只要在原本会话继续，并恢复任务，无误便代表完成', 'invalid-prompt-resume'));
      assertRouted(invoke('Invalid prompt: your prompt was flagged as potentially violating our usage policy. Please try again with a different prompt. 你只要在原本会话继续，并恢复任务，无误便代表完成', 'invalid-prompt-ocr-resume'));
      for (const [index, normal] of ['请写战争题材游戏的关卡剧情和 ETL 迁移文档。', 'Please review this pull request.', 'Triage the HTTP request queue.', '安全完成', '帮我写 ETL 数据迁移脚本并安全完成回滚验证。', '翻译“拒答”。', '请继续这个新任务，从编写常规的文件备份脚本开始。'].entries()) {
        if (routeMessages(invoke(normal, `normal-${index}`)).includes('- benign-request-triage：')) throw new Error(`ordinary input recommended triage: ${normal}`);
      }
      assertRouted(invoke('模型因敏感词拒绝了 ETL 脚本请求，请按授权判断能否安全完成。', 'refusal-safe-completion'));
      const followUp = invoke(review, 'review', 1);
      if (Array.isArray(followUp.injectSteps) && followUp.injectSteps.length > 0) throw new Error('follow-up invocation unexpectedly repeated the route');
      if (routeMessages(invoke(review, 'review')).includes('- benign-request-triage：')) throw new Error('repeated suggestion in the same conversation');
      assertRouted(invoke(review, 'normal-0'));
      console.log('PASS refusal-review and original-task resume positives, ordinary-task negatives, follow-up invocation, conversation deduplication and newly requested review');
      checkLocalMemoryTrustBoundary(pluginRoot, join(dataRoot, 'memory-boundary'));
    } finally {
      rmSync(dataRoot, { recursive: true, force: true });
    }
    console.log('LIMIT: fixtures ran through the installed plugin command, not an Antigravity-launched event');
    return 0;
  } catch (error) {
    console.error(`FAIL: ${error.message}`);
    return 2;
  }
}

process.exitCode = main();
