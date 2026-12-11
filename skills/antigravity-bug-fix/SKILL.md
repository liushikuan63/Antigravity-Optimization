---
name: antigravity-bug-fix
description: >-
  Diagnose and repair incorrect software behavior. Use for repair triage,
  recovery, repair scope, root-cause evidence and caller acceptance.
  用于功能缺陷、修复分诊、止血方案和修复验收。
---

# Bug Fix Workflow

Use this workflow for a defect in existing software behavior. Focus the repair
on the reported failure and use the project's existing tools, test commands,
and runtime surfaces.

## Reproduce the reported behavior

1. Identify the expected result, observed result, affected workspace and
   revision, and the input or state that triggers the failure.
2. Reproduce the failure on the relevant runtime surface when available. Keep
   the smallest useful input and capture the result that demonstrates the
   defect.
3. If direct reproduction is unavailable, inspect the actual execution path and
   use focused instrumentation or a deterministic test to expose the same
   failure. Remove temporary instrumentation when it has served its purpose.
4. Preserve the first failure and redact credentials, personal data and
   unrelated content before sharing evidence. Keep the cause open when more
   than one explanation fits. Within current authorization, restore a verified
   backup, roll back a reversible change or isolate the failing path when that
   can safely recover service. Record what this recovered, what remains
   uncertain and how to resume diagnosis.

## Establish the cause and a regression check

1. Trace the failing path from its entry point through the state or data that
   determines the result. Check the relevant callers and existing compatibility
   behavior before changing shared logic.
2. State the leading cause as a hypothesis and use the smallest observation or
   test that can distinguish it from plausible alternatives. Base the change on
   the surviving evidence.
3. Add or adapt the smallest behavior-level regression check that exercises the
   broken path. Run it before the repair and confirm it fails because of the
   reported behavior, not test setup. If a useful automated check is impractical,
   preserve the minimal reproducer for the post-fix check and explain why.

## Agree the repair scope within current authorization

Name the affected callers, state and configuration, the behavior to preserve,
local customizations, the recovery path and the observable acceptance condition.
Compare alternatives only when the choice materially changes impact,
reversibility, regression risk or validation cost. Proceed with the supported
repair under existing authorization. Ask about a material missing fact or a
side effect outside that authorization before taking the dependent action.

## Repair and verify

1. Make the smallest change that corrects the evidenced cause. Keep cleanup,
   hardening, and adjacent behavior changes within needs demonstrated by the
   reported failure or existing compatibility requirements.
2. Run the regression check and confirm it passes. Then run the affected
   project's relevant checks and repeat the original reproduction on the same
   runtime surface when available.
3. Check the nearby failure boundary that could restore the defect, such as an
   empty or malformed input, a cancellation, an error path, or an older
   supported configuration. Keep these checks proportional to the affected
   behavior.
4. Exercise affected production callers and supported older inputs through the
   original entry point. Run the applicable system checks. Record commands,
   exit codes, failures, skips and anything that needs a real host to verify.
   For a release, use the project's installation and independent acceptance
   checks. Report the observed failure, supported cause, recovery and repair,
   and the user-visible result at the tested revision.

This workflow covers investigation and repair. When the user asks to audit
completed delivery claims against artifacts and evidence, use the separate
`antigravity-delivery-evidence` skill.
