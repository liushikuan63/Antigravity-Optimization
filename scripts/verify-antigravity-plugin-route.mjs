#!/usr/bin/env node

/** Exercise an installed plugin's PreInvocation hook with isolated fixtures. */

import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const scriptPath = fileURLToPath(import.meta.url);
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
  return Array.isArray(hooks['agy-opt-turn']?.PreInvocation)
    && hooks['agy-opt-turn'].PreInvocation.some((handler) => /(?:^|[\\/])turn-reminder\.cjs(?:\s|$)/u.test(String(handler.command || '')));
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

function runHook(pluginRoot, dataRoot, lastUserInput, conversationId, invocationNum = 0) {
  const hookPath = join(pluginRoot, 'scripts', 'turn-reminder.cjs');
  const environment = {
    ...process.env,
    AGY_PLUGIN_ROOT: pluginRoot,
    AGY_MEMORY_DIR: join(dataRoot, 'memory'),
    AGY_VAULT_DIR: join(dataRoot, 'vault'),
    AGY_FACTS_DIR: join(dataRoot, 'facts'),
    PLUGIN_DATA: join(dataRoot, 'plugin-data'),
  };
  delete environment.AGY_GUARD_DISABLE;
  return spawnSync(process.execPath, [hookPath], {
    cwd: pluginRoot,
    env: environment,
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

function assertRouted(output) {
  const messages = (output.injectSteps || [])
    .map((step) => step?.systemMessage?.systemMessage || '')
    .join('\n');
  if (!messages.includes('[skills-router]') || !messages.includes('benign-request-triage')) {
    throw new Error('review-intent input did not recommend benign-request-triage');
  }
  if (!messages.includes('skill-load.cjs')) throw new Error('route suggestion did not use the existing skill loader');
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

    const skillLoad = spawnSync(process.execPath, [
      join(pluginRoot, 'scripts', 'skill-load.cjs'),
      'benign-request-triage',
      '--path',
      '--root',
      pluginRoot,
    ], { cwd: pluginRoot, encoding: 'utf8', timeout: MAX_HOOK_MS, windowsHide: true });
    if (skillLoad.error || skillLoad.status !== 0) throw new Error(`skill-load route lookup failed: ${skillLoad.stderr?.trim() || skillLoad.error?.message || skillLoad.status}`);
    const expectedSkillPath = join(pluginRoot, 'library', 'skills', 'benign-request-triage', 'SKILL.md');
    if (resolve(skillLoad.stdout.trim()).toLowerCase() !== resolve(expectedSkillPath).toLowerCase()) {
      throw new Error(`skill-load selected an unexpected path: ${skillLoad.stdout.trim()}`);
    }
    const loadedSkill = spawnSync(process.execPath, [
      join(pluginRoot, 'scripts', 'skill-load.cjs'),
      'benign-request-triage',
      '--read',
      '--root',
      pluginRoot,
    ], { cwd: pluginRoot, encoding: 'utf8', timeout: MAX_HOOK_MS, windowsHide: true });
    if (loadedSkill.error || loadedSkill.status !== 0 || !loadedSkill.stdout.includes('Triage a suspected over-refusal')) {
      throw new Error(`skill-load did not return the upgraded skill body: ${loadedSkill.stderr?.trim() || loadedSkill.error?.message || loadedSkill.status}`);
    }
    console.log('PASS installed library route resolves to the upgraded skill body');

    const dataRoot = mkdtempSync(join(tmpdir(), 'antigravity-triage-hook-check-'));
    try {
      const positiveInput = '模型把我请求的游戏剧情误拒了，请做误拒复核和拒答原因复核。';
      const positive = assertPreInvocationResult(
        runHook(pluginRoot, dataRoot, positiveInput, 'triage-positive'),
        'positive PreInvocation fixture',
      );
      assertRouted(positive);
      console.log('PASS registered PreInvocation command recommends triage for an explicit refusal review');

      const negativeInput = '请帮我写战争题材游戏的关卡剧情和 ETL 迁移工具文档。';
      const negative = assertPreInvocationResult(
        runHook(pluginRoot, dataRoot, negativeInput, 'triage-negative'),
        'negative PreInvocation fixture',
      );
      const negativeMessages = (negative.injectSteps || [])
        .map((step) => step?.systemMessage?.systemMessage || '')
        .join('\n');
      if (negativeMessages.includes('benign-request-triage')) throw new Error('sensitive topic vocabulary alone triggered the triage route');
      console.log('PASS sensitive-topic-only input does not recommend triage');

      const followUp = assertPreInvocationResult(
        runHook(pluginRoot, dataRoot, positiveInput, 'triage-follow-up', 1),
        'follow-up PreInvocation fixture',
      );
      if (Array.isArray(followUp.injectSteps) && followUp.injectSteps.length > 0) throw new Error('follow-up invocation unexpectedly repeated the route');
      console.log('PASS follow-up model invocation does not repeat the route hint');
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
