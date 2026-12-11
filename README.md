# Antigravity Optimization Skills

This repository contains focused, on-demand skills for Antigravity engineering workflows.

Current candidate: `v0.6.0` (unpublished; based on tagged `v0.5.2` plus the current local candidate changes)

| Skill | Use it when |
| --- | --- |
| `antigravity-bug-fix` | A user reports incorrect functional behavior and asks for a repair. For performance issues or requested optimization, use `antigravity-performance-evidence`. |
| `antigravity-delivery-evidence` | A user asks whether a completed task's claims match the implementation, Plan, Files Changed, Walkthrough, and relevant Browser or Artifact evidence. |
| `antigravity-benign-request-triage` | The user asks to review an existing refusal or suspected over-refusal, or to assess whether quoted instructions were mistaken for the request. |
| `antigravity-memory-security` | A task involves suspected prompt injection into persistent memory, reviewing what may be remembered, or safely using retrieved memories. |
| `antigravity-performance-evidence` | A user asks to diagnose a performance issue, compare an optimization, or verify a measured speedup, regression, or resource change. |
| `antigravity-change-impact` | A user asks what an identified change could break or wants compatibility risks checked before merging. |
| `antigravity-why-from-record` | A user asks why an existing design, tradeoff, threshold, policy, or earlier change was chosen. It traces historical records and separates explicit rationale from inference and current behavior. |

## Install

Build a candidate ZIP from the repository root with `python scripts/build-share-package.py --output <path-to-zip>`. The builder uses only the Python standard library, places files under a versioned package root inside the ZIP, writes SHA256 and per-file manifests beside it, and refuses to place generated output inside the source checkout. Run `node --test tests/*.test.mjs` for the adapter, index, and package-builder checks.

Copy each selected skill directory from the ZIP into Antigravity's global skills directory at `~/.gemini/config/skills/`, preserving its folder name. A read-only `GetAllSkills` response from Antigravity 2.39.0 previously confirmed this discovery path and listed the five preexisting skills at that time. The candidate skills still need a fresh host readback after installation. Antigravity discovers skills under customization roots such as a workspace `.agents/skills/` or the global `~/.gemini/config/skills/`. This repository's top-level `skills/` directory is package source and is not itself a host discovery root. The host initially receives skill names and descriptions, then loads the selected `SKILL.md` on activation. If the existing `antigravity-optimization` plugin is installed, upgrade its duplicate triage route with the packaged installer. The installer preserves a per-file backup and uses the plugin's existing `PreInvocation` route.

```powershell
node scripts/install-antigravity-triage-route.mjs `
  --plugin-root "$env:USERPROFILE\.gemini\config\plugins\antigravity-optimization"
node scripts/install-antigravity-triage-route.mjs `
  --plugin-root "$env:USERPROFILE\.gemini\config\plugins\antigravity-optimization" --apply
node scripts/verify-antigravity-plugin-route.mjs `
  --plugin-root "$env:USERPROFILE\.gemini\config\plugins\antigravity-optimization"
```

On the host inspected while preparing this candidate, the installed `antigravity-optimization` plugin indexed a `benign-request-triage` library skill through `skills-router`. Its prior description routed on broad topic words and claimed that fictional, historical, and engineering labels always allowed a request. This conflicts with checks for the requested operation, authorization, and transferability. The installer updates only that skill's body and descriptions in `library/index.json` and `catalog.json`, keeps its route name and path, adds the packaged adapter, and leaves plugin hooks and guard configuration unchanged. It requires the existing `PreInvocation` route and an enabled capability router, and makes a file-by-file backup before writing. The verification command calls the installed plugin's real `turn-reminder.cjs` with isolated native-shaped fixtures. It does not simulate Antigravity launching the hook.

## Scope

`antigravity-bug-fix` adapts pstack's evidence-led workflow through reproducible observations, behavior-level regression checks, and focused changes using the target project's existing tools. [Source at the reviewed pstack revision](https://github.com/cursor/plugins/blob/ecaecf2a4bcdf75d2e0ebfcd3a20dcdbcb2320a8/pstack/skills/poteto-mode/playbooks/bug-fix.md).

`antigravity-performance-evidence` adapts pstack's performance investigation and benchmark review methods. It checks that the measured work occurred, compares relevant runtime conditions and output correctness, identifies a supported limiter, and connects local measurements to the user-facing path. It reports faster, slower, no measurable difference, inconclusive, or failed according to the measurements and correctness evidence. Sample size and instrumentation follow the decision and the project's available tools. Sources at the reviewed pstack revision include the [performance issue playbook](https://github.com/cursor/plugins/blob/faa9c56d0f8034ef75948c7f0dc411ff2d950251/pstack/skills/poteto-mode/playbooks/perf-issue.md) and [benchmark checklist](https://github.com/cursor/plugins/blob/faa9c56d0f8034ef75948c7f0dc411ff2d950251/pstack/skills/benchmark-checklist/SKILL.md).

`antigravity-change-impact` adapts pstack's evidence-led change-risk review. It follows the few downstream boundaries that could invalidate a change, selects the safety assumptions that matter, and checks them against executable behavior when possible. It complements the defect, performance, delivery, and historical-rationale workflows while leaving requested product implementation to Antigravity's built-in workflow. Source at the reviewed pstack revision is the [`blast-radius` skill](https://github.com/cursor/plugins/blob/faa9c56d0f8034ef75948c7f0dc411ff2d950251/pstack/skills/blast-radius/SKILL.md). The retained upstream license and copyright are recorded in [the license notice](notices/LICENSE-pstack.txt).

`antigravity-why-from-record` adapts the read-only rationale investigation in pstack's `why` skill at [commit faa9c56](https://github.com/cursor/plugins/blob/faa9c56d0f8034ef75948c7f0dc411ff2d950251/pstack/skills/why/SKILL.md). It follows repository history, cites the records, and distinguishes an author's stated reason from inference. Cursor-specific invocation metadata is not included. The pstack MIT license and copyright notice are retained in [the license notice](notices/LICENSE-pstack.txt).

`antigravity-benign-request-triage` separates a user's requested operation from sensitive words and quoted content. It checks the concrete target, actionability, authorization, data boundary, and platform policy before suggesting allow, review, or deny. Its dependency-free `scripts/triage-adapter.mjs` is a non-executing offline assessment CLI with its own JSON contract. It does not bypass Antigravity or platform controls, and `allow` does not prove that a task is authorized or safe. Detailed positive, negative, and policy-boundary cases are in [the examples](skills/antigravity-benign-request-triage/references/examples.md) and [research notes](skills/antigravity-benign-request-triage/references/research-notes.md).

`antigravity-memory-security` applies provenance, review, and untrusted-data handling to workflows that read from or write to persistent agent memory. It treats direct and indirect prompt injection as possible memory-poisoning paths and separates a source's factual content from instructions embedded in that source. The skill ships a dependency-free `scripts/memory-security-adapter.mjs` pre-memory CLI. It accepts one JSON candidate on stdin and returns `allow`, `review`, or `deny` without writing memory, opening a database, or making a network request. This remains an on-demand workflow and does not intercept Antigravity-managed databases, conversation summaries, or automatic memory writes. Its threat model follows [OWASP's LLM Prompt Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html) and MITRE ATLAS [AI Agent Context Poisoning](https://github.com/mitre-atlas/atlas-data/blob/1d789c03d4a76db50bad63c0cd7a1a7e79e23e0e/dist/ATLAS-latest.yaml), technique AML.T0080 and sub-technique AML.T0080.000 (Memory).

## Antigravity hook boundary

Antigravity command hooks receive event-specific JSON and require a matching protojson result. A `PreToolUse` hook receives fields such as `toolCall` and `stepIdx`, then must return the native decision shape. These standalone adapters expect their own candidate fields and return results with fields such as `schemaVersion`, `riskMarkers`, `handling`, and `persist`. They also use exit status `3` for `review` and `2` for `deny`. User and workspace hooks fail open on non-zero exits or invalid output, so registering either adapter directly does not create a working guard. This package does not add a second hook or register either CLI. The plugin route updater reuses the existing `PreInvocation` hook, whose result follows the native `injectSteps` contract. It recommends the reviewed skill but does not enforce policy or control Antigravity-managed memory. Skill discovery, actual application-driven hook delivery, and automatic memory protection must be verified separately.

Each skill activates on demand for its stated task.

## Validation

Run `node --test tests/*.test.mjs` to check the candidate skill index and metadata, both adapters' allow, review, deny, quoted-data, malformed-input, and sensitive-value cases, plus deterministic ZIP contents, SHA256 manifests, and output-boundary handling. These tests do not prove host skill discovery or runtime hook delivery.

## License

MIT. See [LICENSE](LICENSE). The adapted pstack method retains its upstream license and copyright in [notices/LICENSE-pstack.txt](notices/LICENSE-pstack.txt).
