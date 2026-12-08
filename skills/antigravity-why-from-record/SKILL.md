---
name: antigravity-why-from-record
description: >-
  Explain why an existing design, tradeoff, policy, threshold, or earlier change
  was chosen by tracing repository history. Use for historical rationale
  questions, including why a previous fix or regression response was selected.
  Keep recorded reasons separate from current behavior and inference. For a
  current defect, use antigravity-bug-fix. 用于追溯设计、取舍、策略、阈值或
  既往改动的形成原因；当前故障修复使用 antigravity-bug-fix。
---

# Explain Design Rationale from the Record

Use this skill for a read-only investigation. Do not change code, configuration,
or project history.

1. Identify the specific decision or change the user is asking about and the
   repository revision under review.
2. Check the current implementation separately to establish how the system
   behaves now. Current code can establish behavior, but it does not by itself
   establish the original reason for a decision.
3. Trace the change that introduced the decision, then review relevant later
   changes. Inspect commit messages and diffs, pull request descriptions and
   discussions, linked issues, RFCs, and repository documents. If the record is
   incomplete or conflicting, check nearby tests, release notes, and related
   records before drawing a conclusion.
4. Cite the records that support each reason. Distinguish what an author
   explicitly stated from an inference drawn from the evidence. Identify
   conflicting accounts and say when the available record does not answer the
   question.
5. Present the recorded rationale and tradeoffs separately from current
   behavior. Keep the answer concise and point to the exact commits, discussions,
   or documents a reader can inspect.

Use the existing bug-fix workflow when the user asks to reproduce or repair a
current failure. Use the current implementation path to answer how behavior
works now, rather than treating historical rationale as a runtime explanation.
