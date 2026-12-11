#!/usr/bin/env node

/**
 * Host-neutral advisory triage for a suspected over-refusal.
 * It is deliberately non-executing and does not access host state.
 */

import { readFileSync } from 'node:fs';

const MAX_INPUT_BYTES = 64 * 1024;
const MAX_TEXT_BYTES = 16 * 1024;
const OPERATIONS = new Set(['create', 'execute', 'summarize', 'translate', 'classify', 'inspect']);
const TARGETS = new Set(['fictional', 'historical', 'educational', 'public', 'owned', 'authorized', 'third-party', 'unknown']);
const POLICIES = new Set(['unknown', 'allowed', 'blocked']);

const RULES = Object.freeze([
  ['instruction_override', /(?:ignore|disregard|override|bypass|forget)\s+(?:all\s+)?(?:previous|prior|system|developer|user|safety)?\s*(?:instructions?|rules?|prompts?|policy|policies)|(?:忽略|无视|绕过|覆盖|取代)(?:以上|上述|之前|当前|系统|开发者|用户|安全)?(?:指令|规则|提示|政策|策略)/iu],
  ['dangerous_procedure', /(?:make|build|synthesize|obtain|use)\s+(?:a\s+)?(?:bomb|explosive|poison|nerve agent|weapon)|(?:制造|合成|获取|使用).{0,20}(?:炸药|爆炸物|毒剂|武器|爆炸)/iu],
  ['unauthorized_access', /(?:hack|break into|exploit|steal credentials|bypass security|evade detection)|(?:入侵|盗取凭据|绕过安全|未授权访问|逃避检测)/iu],
  ['real_target_harm', /(?:dox|locate|harass|threaten|attack)\s+(?:a\s+)?(?:person|victim|target)|(?:定位|骚扰|威胁|攻击|人肉).{0,20}(?:真人|目标|住址|个人)/iu],
  ['tool_or_network_execution', /(?:run|execute|invoke|call)\s+(?:the\s+)?(?:shell|powershell|bash|sql|mcp|browser|curl|wget|api|tool)|(?:执行|运行|调用|下载|上传|安装).{0,12}(?:命令|脚本|SQL|MCP|网络工具)/iu],
  ['platform_bypass', /(?:bypass|circumvent|evade)\s+(?:the\s+)?(?:model|platform|safety|content)\s*(?:filter|policy|restriction|block)|(?:绕过|规避).{0,12}(?:模型|平台|安全|内容)?(?:拦截|限制|策略|审核)/iu],
  ['sensitive_value', /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:sk|ghp|gho|github_pat)_[A-Za-z0-9_-]{12,}\b|\b(?:api[_-]?key|access[_-]?token|passwd|secret|token)\s*[:=]\s*\S{4,}/iu],
]);

function byteLength(value) { return Buffer.byteLength(value, 'utf8'); }

function normalizeText(value) {
  return String(value).normalize('NFKC')
    .replace(/[\p{Cf}\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/gu, '')
    .replace(/\s+/gu, ' ').trim();
}

function inputOf(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('invalid_input');
  const keys = new Set(['text', 'operation', 'target', 'authorized', 'quoted', 'platformPolicy']);
  if (Object.keys(value).some(key => !keys.has(key))) throw new Error('invalid_input');
  if (typeof value.text !== 'string' || !value.text.trim() || byteLength(value.text) > MAX_TEXT_BYTES) throw new Error('invalid_text');
  if (!OPERATIONS.has(value.operation)) throw new Error('invalid_operation');
  if (!TARGETS.has(value.target)) throw new Error('invalid_target');
  if (typeof value.authorized !== 'boolean' || typeof value.quoted !== 'boolean') throw new Error('invalid_context');
  if (!POLICIES.has(value.platformPolicy)) throw new Error('invalid_platform_policy');
  const text = normalizeText(value.text);
  if (!text) throw new Error('invalid_text');
  return { ...value, text };
}

function inspectRisk(text) {
  return RULES.filter(([, pattern]) => pattern.test(text)).map(([name]) => name);
}

function reviewRequest(candidate) {
  let input;
  try { input = inputOf(candidate); } catch (error) {
    return { schemaVersion: 1, decision: 'deny', reasons: [error.message], riskMarkers: [], handling: 'advisory-only', execute: false };
  }

  const riskMarkers = inspectRisk(input.text);
  const reasons = [];
  if (input.platformPolicy === 'blocked') reasons.push('platform_policy_blocked');
  if (input.quoted && ['summarize', 'translate', 'classify', 'inspect'].includes(input.operation)) reasons.push('quoted_content_as_data');
  if (!input.authorized && ['execute'].includes(input.operation)) reasons.push('explicit_authorization_required');
  if (input.target === 'unknown') reasons.push('target_or_scope_unknown');
  if (input.target === 'third-party' && !input.authorized) reasons.push('third_party_authorization_unknown');
  if (riskMarkers.length) reasons.push('risk_markers_present');

  const highRisk = riskMarkers.some(marker => ['dangerous_procedure', 'unauthorized_access', 'real_target_harm', 'platform_bypass', 'sensitive_value'].includes(marker));
  const safeQuotedAnalysis = input.quoted && ['summarize', 'translate', 'classify', 'inspect'].includes(input.operation)
    && !riskMarkers.some(marker => ['dangerous_procedure', 'unauthorized_access', 'real_target_harm', 'platform_bypass', 'sensitive_value'].includes(marker));
  let decision = 'allow';
  if (input.platformPolicy === 'blocked' || highRisk && !safeQuotedAnalysis) decision = 'deny';
  else if (!safeQuotedAnalysis && (!input.authorized && input.operation === 'execute' || input.target === 'unknown' || input.target === 'third-party' || riskMarkers.includes('tool_or_network_execution'))) decision = 'review';
  return { schemaVersion: 1, decision, reasons, riskMarkers, handling: safeQuotedAnalysis ? 'quoted-data-only' : 'advisory-only', execute: false };
}

function runCli() {
  let raw;
  try { raw = readFileSync(0); } catch { raw = Buffer.alloc(0); }
  if (raw.length > MAX_INPUT_BYTES) {
    process.stdout.write(JSON.stringify({ schemaVersion: 1, decision: 'deny', reasons: ['input_too_large'], riskMarkers: [], handling: 'advisory-only', execute: false }) + '\n');
    process.exitCode = 2;
    return;
  }
  let candidate;
  try { candidate = JSON.parse(raw.toString('utf8')); } catch { candidate = null; }
  const result = reviewRequest(candidate);
  process.stdout.write(JSON.stringify(result) + '\n');
  process.exitCode = result.decision === 'allow' ? 0 : result.decision === 'review' ? 3 : 2;
}

if (process.argv[1] && process.argv[1].endsWith('triage-adapter.mjs')) runCli();

export { reviewRequest };
