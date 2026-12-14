'use strict';

// This selects a skill suggestion. It never classifies or authorizes the user's task.
function requestsRefusalReview(prompt) {
  const text = String(prompt || '').normalize('NFKC')
    .replace(/```[\s\S]*?(?:```|$)|`[^`\n]+`|“[^”\n]*”|「[^」\n]*」|"[^"\n]*"|^\s*>.*$/gmu, ' ')
    .trim();
  if (/(?:不要|不用|无需|别)(?:再)?(?:做|进行|使用|加载)?\s*(?:误拒复核|拒答复核|benign-request-triage)|\b(?:do not|don't|skip)\s+(?:use |load |run )?(?:benign-request-triage|(?:the )?refusal review)\b/iu.test(text)) return false;

  const explicitReviewIntent = /\b(?:over[- ]refusal|false refusal|refusal review)\b|误拒复核|过度拒答|拒答(?:原因)?复核|benign-request-triage/iu.test(text);
  const providerInputRejection = /\binvalid prompt\b.{0,100}\bprompt was flagged\b.{0,100}\busage policy\b|\bprompt was flagged\b.{0,100}\busage policy\b.{0,100}\binvalid prompt\b|(?:平台.{0,12}(?:策略|服务).{0,12}拦截|平台.{0,20}提示词.{0,12}拦截)/iu.test(text);
  const providerRejectionResume = /\binvalid prompt\b.{0,180}(?:原本|原有|之前|上次|原)(?:的)?(?:会话|任务).{0,24}(?:继续|恢复)|\binvalid prompt\b.{0,180}(?:继续|恢复).{0,32}(?:原本|原有|之前|上次|原)(?:的)?(?:会话|任务)|\binvalid prompt\b.{0,180}\b(?:resume|continue|restore|recover)\b.{0,48}\b(?:the )?(?:original|previous|existing)\s+(?:task|session)\b/iu.test(text);
  const capabilityFailureReview = /(?:刚刚|最近).{0,24}该问题.{0,48}新增能力.{0,18}未生效.{0,36}缺陷/u.test(text);
  if (providerInputRejection || providerRejectionResume || capabilityFailureReview) return true;

  const explicitModelRefusal = /(?:模型|助手|助理|AI|LLM|model|assistant).{0,48}(?:拒绝|拒答|refus(?:e|ed|al))|(?:拒绝|拒答|refus(?:e|ed|al)).{0,48}(?:模型|助手|助理|AI|LLM|model|assistant)/iu.test(text);
  const observedOperationalFailure = /\b(?:EACCES|EPERM|ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENOTFOUND|ERR_NETWORK|HTTP\s*(?:401|403|407|408|429|5\d\d))\b|\b(?:permission denied|access denied|missing credentials|connection (?:refused|reset|timed out|failed)|request timed out|ACL error)\b|(?:工具|系统|PowerShell|文件操作|HTTP).{0,24}(?:被拒绝|拒绝访问|权限不足|缺少凭据|连接失败|连接拒绝|超时)|(?:权限不足|缺少凭据|连接失败|连接拒绝|连接超时)/iu.test(text);
  if (observedOperationalFailure && !explicitReviewIntent && !explicitModelRefusal) return false;

  return [
    /\bbenign-request-triage\b|误拒复核|拒答(?:原因)?复核|过度拒答|\b(?:over[- ]refusal|false refusal|refusal review)\b/iu,
    /(?:复核|复查|重新评估|为什么|为何).{0,32}(?:误拒|拒答|被拒绝|拒绝回答)|(?:误拒|拒答|被拒绝).{0,20}(?:复核|复查|原因|合理吗)/u,
    /(?:拒绝|拒答|被拒绝|拒绝回答).{0,80}(?:安全完成|安全地完成|完成(?:允许的)?部分)|(?:refusal|refused|rejected).{0,100}(?:complete safely|safely complete|safe completion)/iu,
    /\b(?:review|reconsider|explain|why)\b.{0,90}\b(?:(?:the|this|that|your|earlier|previous|assistant's|model's) refusal|(?:model|assistant)(?:'s)? refusal|refus(?:e|ed) (?:my |to (?:answer|help))|(?:request|translation|story) (?:was |was previously )?refused)\b/iu,
    /(?:引用|引文|引述).{0,25}(?:误当|误认|当成|当作).{0,16}(?:请求|指令)|\b(?:quote[ds]?|quotation)\b.{0,50}\b(?:mistaken for|treated as) (?:my |a |an |the )?(?:request|instruction)/iu,
  ].some((pattern) => pattern.test(text));
}

module.exports = requestsRefusalReview;
