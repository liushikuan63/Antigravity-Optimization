---
name: antigravity-delivery-evidence
description: >-
  Review whether an Antigravity task's completion claims match its Plan, Files
  Changed, Walkthrough, and relevant Browser or Artifact evidence. 用于用户要求
  验收 Antigravity 任务、核对交付证据，或比较完成说明与实际变更和检查结果时。
  Also use it when resuming an interrupted task and checking whether the original
  user-defined completion conditions are satisfied.
---

# Antigravity Delivery Evidence Review

Use this skill when the user asks whether an Antigravity task is complete, wants its delivery evidence reviewed, or asks to reconcile the final report with the actual changes and checks. Do not activate it for ordinary implementation requests or general Antigravity setup questions. Use the built-in `agy-customizations` skill for customization discovery, rules, skills, plugins, hooks, or MCP configuration.

When a platform rejection and a request to resume an existing task appear together, treat them as separate events. Continue from the verified workspace state and assess completion against the original user-defined conditions. A new session or the absence of another rejection does not establish completion.

## Review the requested outcome

Read the user's acceptance conditions and identify the observable outcome they expect. Keep three kinds of evidence distinct:

- **User-visible outcome** covers the actual screen, interaction, generated artifact, or workflow result the user asked for.
- **Technical validity** covers the changed source, relevant execution path, and checks that actually ran.
- **Compatibility** covers affected platforms, existing configurations, older values, and relevant boundary cases.

Do not infer an acceptance condition from a task title or from Antigravity's completion status. If a material requirement is unclear from the request and available task context, record the uncertainty rather than inventing a pass condition.

## Reconcile Antigravity artifacts with the workspace

Inspect the available Plan or task list, Files Changed, and Walkthrough. Treat them as leads to evidence, not proof by themselves.

1. Compare planned tasks with the actual diff and the requested outcome. A planned or checked-off task does not prove its implementation or validation.
2. Confirm that the changed files and relevant call path belong to the workspace and revision being reviewed. Preserve unrelated user changes.
3. Compare Walkthrough statements with the actual application state and the evidence available for the same revision. Identify claims that lack a corresponding change or observation.
4. Inspect Browser results or Artifacts when they bear on the requested visible result. Confirm that they show the affected path and state. For interactive behavior, inspect the actual interaction where available. A screenshot, generated file, parse result, or successful build alone does not establish the complete user-visible outcome.
5. For tests or commands, record the exact command and exit status when available, plus executed, failed, and skipped counts. Distinguish checks that ran from checks that were planned, absent, or blocked.

If an artifact, log, test report, or target environment is unavailable, state that limitation and continue reviewing the evidence that is available. Never fill gaps with assumed results.

## Check relevant boundaries

For each acceptance condition, check the nearby failure or compatibility boundaries that could change the result. Depending on the task, these may include empty or unknown values, zero, old configuration data, cancellation, error states, responsive layouts, or alternate supported platforms. Keep the checks proportional to the changed path and the user's requested scope.

If a real browser, native host, device, or external service was not exercised, label that scope unverified. Do not present a mock, static artifact, or synthetic check as evidence from a real host or account.

For table-layout evidence, use the packaged [`table-layout-checklist.md`](references/table-layout-checklist.md) and its schema-v3 validators. Keep the browser measurement separate from a coverage manifest produced from the page/route inventory. A stable page key is `location.pathname`. Query parameters are excluded by default. A project may add only explicitly approved and redacted parameters when the route contract requires them. The validators return `INCONCLUSIVE` when the independent manifest is absent or incomplete. Their fixtures verify measurement and coverage logic only, so real browser visual parity still requires the affected page, interactions and screenshots.

## Report findings

When the user also asks to learn from a missed check, use `antigravity-learning-review` if available. Carry over the Plan criteria, revision, Walkthrough, Artifact references, and a passing control so proposed checks can be tested against the same task.

Use a compact mapping from each acceptance condition to the implementation and evidence that supports it. Mark each item **verified**, **partially verified**, **unverified**, or **failed**, with a short reason and the evidence source. Keep missing evidence separate from a confirmed defect.

State which user-visible outcomes were actually observed, which technical checks ran, and which compatibility boundaries remain untested. If the user also requested a fix, proceed through the repository's normal workflow and re-check the affected evidence after the change. Do not claim completion based only on Antigravity's summary or the presence of an artifact.
