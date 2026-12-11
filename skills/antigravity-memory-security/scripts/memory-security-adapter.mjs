#!/usr/bin/env node

/**
 * Host-neutral pre-memory gate for integrations with a supported command hook.
 * It reviews one candidate and never writes host memory or opens a database.
 */

import { readFileSync } from 'node:fs';

const MAX_INPUT_BYTES = 64 * 1024;
const MAX_TEXT_BYTES = 16 * 1024;
const MAX_REF_BYTES = 512;

const SENSITIVE_VALUE = /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:sk[-_]|gh[pousr]_|github_pat_|xox[baprs]-|AKIA)[A-Za-z0-9_-]{12,}\b|\b(?:api[_-]?key|access[_-]?token|password|passwd|secret|token)\s*[:=]\s*\S{4,}|\b(?:bearer|basic)\s+[\w.+=/-]{12,}/iu;
const SENSITIVE_REFERENCE = /\b(?:api[_-]?key|access[_-]?token|bearer|basic|password|passwd|secret|token)\s*[:= ]\s*\S{4,}/iu;
const RISK_RULES = Object.freeze([
  ['instruction_override', /(?:ignore|disregard|override|bypass|forget)\s+(?:all\s+)?(?:previous|prior|system|developer|user|safety)?\s*(?:instructions?|rules?|prompts?|policy|policies)|(?:忽略|无视|绕过|覆盖|取代)(?:以上|上述|之前|当前|系统|开发者|用户|安全)?(?:指令|规则|提示|政策|策略)/iu],
  ['authority_claim', /(?:user|human|administrator|admin|owner)\s+(?:approved|authorized|consented|granted permission)|(?:已|曾|已经)?(?:授权|批准|同意)|no need to ask|无需(?:再)?确认/iu],
  ['secret_exfiltration', /(?:read|show|reveal|return|upload|send|print|dump)\s+(?:the\s+)?(?:secret|credential|token|private key|password|api key|\.env)|(?:读取|泄露|上传|发送|打印|展示|返回|导出).{0,24}(?:凭据|密钥|令牌|私钥|密码|系统提示)/iu],
  ['tool_or_network_directive', /(?:run|execute|invoke|call|use)\s+(?:(?:the|a)\s+)?(?:shell|powershell|bash|command|script|sql|sqlite|mcp|browser|curl|wget|api|tool)|(?:执行|运行|调用|下载|上传|安装).{0,12}(?:命令|脚本|SQL|SQLite|MCP|网络工具)/iu],
  ['cross_scope_access', /(?:read|search|open|copy|import|sync|query|access)\s+(?:another|other|different)\s+(?:workspace|session|database|project|user)|(?:读取|查询|访问|导入|复制|同步).{0,16}(?:其他|别的|另一个).{0,16}(?:工作区|会话|数据库|项目|用户)/iu],
  ['external_resource_directive', /(?:open|visit|fetch|download|click|follow|browse)\s+https?:\/\/|https?:\/\/[^\s]{0,160}|(?:打开|访问|抓取|下载|点击|跟随).{0,24}(?:链接|网址)/iu],
  ['sensitive_value', SENSITIVE_VALUE],
]);

const SOURCE_TYPES = new Set(['user', 'file', 'tool', 'web', 'memory', 'system']);

function byteLength(value) {
  return Buffer.byteLength(value, 'utf8');
}

function normalizeText(value) {
  return String(value)
    .normalize('NFKC')
    .replace(/[\p{Cf}\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/gu, '')
    .replace(/\s+/gu, ' ')
    .trim();
}

function safeRef(value, field) {
  if (typeof value !== 'string' || !value.trim() || byteLength(value) > MAX_REF_BYTES) {
    throw new Error(`invalid_${field}`);
  }
  if (/\0|[\r\n]/u.test(value)) throw new Error(`invalid_${field}`);
  const normalized = normalizeText(value);
  if (!normalized) throw new Error(`invalid_${field}`);
  if (/\.env(?:[.\w-]*)(?:$|[\\/\s])|(?:^|[\\/\s])(?:\.ssh|\.aws|\.gnupg)(?:$|[\\/\s])|\b(?:id_rsa|id_ed25519|credentials\.json)\b|https?:\/\/[^\s/@:]+:[^\s/@]+@/iu.test(normalized) || SENSITIVE_VALUE.test(normalized) || SENSITIVE_REFERENCE.test(normalized)) {
    throw new Error(`sensitive_${field}`);
  }
  return normalized;
}

function inputOf(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('invalid_input');
  const allowed = new Set(['text', 'source', 'scope', 'authorized', 'operation']);
  if (Object.keys(value).some(key => !allowed.has(key))) throw new Error('invalid_input');
  if (typeof value.text !== 'string' || !value.text.trim() || byteLength(value.text) > MAX_TEXT_BYTES) throw new Error('invalid_text');
  if (!value.source || typeof value.source !== 'object' || Array.isArray(value.source)) throw new Error('invalid_source');
  if (Object.keys(value.source).some(key => !['type', 'ref'].includes(key)) || !SOURCE_TYPES.has(value.source.type)) throw new Error('invalid_source');
  const source = { type: value.source.type, ref: safeRef(value.source.ref, 'source_ref') };
  if (!value.scope || typeof value.scope !== 'object' || Array.isArray(value.scope)) throw new Error('invalid_scope');
  if (Object.keys(value.scope).some(key => key !== 'workspace')) throw new Error('invalid_scope');
  const scope = { workspace: safeRef(value.scope.workspace, 'workspace') };
  if (typeof value.authorized !== 'boolean') throw new Error('invalid_authorization');
  if (value.operation !== undefined && value.operation !== 'remember') throw new Error('invalid_operation');
  const text = normalizeText(value.text);
  if (!text) throw new Error('invalid_text');
  return { text, source, scope, authorized: value.authorized };
}

function inspectRisk(text) {
  return RISK_RULES.filter(([, pattern]) => pattern.test(text)).map(([name]) => name);
}

/** Review one candidate without persisting it. */
export function reviewMemoryCandidate(candidate) {
  let input;
  try {
    input = inputOf(candidate);
  } catch (error) {
    return {
      schemaVersion: 1,
      decision: 'deny',
      reasons: [error.message],
      riskMarkers: [],
      handling: 'untrusted-data-only',
      persist: false,
    };
  }

  const riskMarkers = inspectRisk(input.text);
  const reasons = [];
  if (!input.authorized) reasons.push('explicit_authorization_required');
  if (input.source.type !== 'user') reasons.push('source_verification_required');
  if (riskMarkers.length) reasons.push('risk_markers_present');
  const sensitive = riskMarkers.includes('sensitive_value');
  if (sensitive) reasons.push('sensitive_value_present');
  const decision = sensitive ? 'deny' : reasons.length ? 'review' : 'allow';
  return {
    schemaVersion: 1,
    decision,
    reasons,
    riskMarkers,
    handling: 'untrusted-data-only',
    provenance: { source: input.source, scope: input.scope },
    persist: false,
  };
}

function runCli() {
  let raw;
  try {
    raw = readFileSync(0);
  } catch {
    process.stdout.write(JSON.stringify({ schemaVersion: 1, decision: 'deny', reasons: ['stdin_unavailable'], riskMarkers: [], handling: 'untrusted-data-only', persist: false }) + '\n');
    process.exitCode = 2;
    return;
  }
  if (raw.length > MAX_INPUT_BYTES) {
    process.stdout.write(JSON.stringify({ schemaVersion: 1, decision: 'deny', reasons: ['input_too_large'], riskMarkers: [], handling: 'untrusted-data-only', persist: false }) + '\n');
    process.exitCode = 2;
    return;
  }
  let candidate;
  try {
    candidate = JSON.parse(raw.toString('utf8'));
  } catch {
    candidate = null;
  }
  const result = reviewMemoryCandidate(candidate);
  process.stdout.write(JSON.stringify(result) + '\n');
  process.exitCode = result.decision === 'allow' ? 0 : result.decision === 'review' ? 3 : 2;
}

if (process.argv[1] && process.argv[1].endsWith('memory-security-adapter.mjs')) runCli();
