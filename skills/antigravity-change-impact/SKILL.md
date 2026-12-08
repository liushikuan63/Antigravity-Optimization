---
name: antigravity-change-impact
description: >-
  Assess how an identified code change could affect downstream behavior,
  external contracts, persisted data, lifecycle paths, and supported
  configurations. Use when asked what a diff could break or to review change
  impact before merging. Use antigravity-bug-fix for reproducing and repairing
  a reported behavior defect. Use antigravity-delivery-evidence to audit
  completed task claims.
---

# Change Impact Review

Use this workflow to assess the effects of a named diff or proposed change. Keep product files unchanged during the review. Use Antigravity's built-in planning and implementation workflow for requested product changes.

## Anchor the review

1. Confirm the workspace, revision, and exact diff under review. Read changed and deleted code with enough surrounding context to understand the behavior that changes.
2. Record the expected behavior and the paths users or dependent components take through the affected code. Follow shared contracts and state boundaries where a changed result is consumed.
3. Identify the behavior that must remain stable across this change. Depending on the code, include API or wire formats, persisted data, event and resource lifecycles, cancellation, concurrency, caches, error handling, feature flags, and older supported configuration.

## Select and verify material risks

4. Choose the few safety assumptions that could change the outcome. For each one, describe the failure path, the affected boundary, its likelihood and impact, and the source evidence with real file and line references.
5. Verify the decisive assumptions with the strongest affordable check. Prefer a focused test or temporary script that exercises the production implementation and fails when the assumption is false. Use the project's existing fixtures and test commands where practical.
6. Check the observable result as well as the call graph. Confirm that the relevant work ran, its output is correct, and failure, cancellation, or compatibility behavior remains covered.
7. When executable evidence is unavailable, state the evidence level reached and keep the assumption unverified. A search result or source pointer can narrow a risk, while a focused run can prove how the real code behaves under the tested input.

## Report the result

Summarize the change's behavior, the highest-impact assumptions and their checks, confirmed risks, cleared risks, and remaining unknowns. Keep confirmed breakage distinct from plausible risk. Point to the cheapest next check when the available evidence cannot resolve an important assumption.

Use `antigravity-bug-fix` when the user asks to reproduce and repair a behavior defect. Use `antigravity-performance-evidence` when the decision depends on a measured performance change. Use `antigravity-delivery-evidence` when the task is to reconcile completion claims with the delivered changes and evidence.

## Source

This skill adapts the evidence-led change-risk method in pstack's `blast-radius` skill at [reviewed commit faa9c56](https://github.com/cursor/plugins/blob/faa9c56d0f8034ef75948c7f0dc411ff2d950251/pstack/skills/blast-radius/SKILL.md). It is written for Antigravity's skill discovery and local project checks.
