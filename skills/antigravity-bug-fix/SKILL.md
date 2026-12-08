---
name: antigravity-bug-fix
description: >-
  Reproduce, diagnose, and fix a functional defect using root-cause evidence
  and behavior-level regression checks. Use when the user reports incorrect
  functional behavior in existing software and requests a repair. For a
  performance issue or requested optimization, use antigravity-performance-evidence.
  Use the implementation workflow for new behavior, read-only review guidance
  for code review, and antigravity-delivery-evidence to audit delivery claims.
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
4. If the behavior cannot be reproduced or tied to evidence, report what was
   checked and keep the cause unresolved. Make a fix only when reproduction or
   a discriminating test supports it.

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
4. Report the observed failure, evidenced cause, repair, exact checks and
   results, and any runtime surface or boundary that could not be verified.
   Distinguish a passing test from a successful user-visible reproduction.

This workflow covers investigation and repair. When the user asks to audit
completed delivery claims against artifacts and evidence, use the separate
`antigravity-delivery-evidence` skill.
