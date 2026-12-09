# Antigravity Optimization Skills

This repository contains focused, on-demand skills for Antigravity engineering workflows.

Current release: [v0.5.2](https://github.com/liushikuan63/Antigravity-Optimization/releases/tag/v0.5.2) · [ZIP](https://github.com/liushikuan63/Antigravity-Optimization/releases/download/v0.5.2/antigravity-optimization-skills-v0.5.2.zip)

| Skill | Use it when |
| --- | --- |
| `antigravity-bug-fix` | A user reports incorrect functional behavior and asks for a repair. For performance issues or requested optimization, use `antigravity-performance-evidence`. |
| `antigravity-delivery-evidence` | A user asks whether a completed task's claims match the implementation, Plan, Files Changed, Walkthrough, and relevant Browser or Artifact evidence. |
| `antigravity-performance-evidence` | A user asks to diagnose a performance issue, compare an optimization, or verify a measured speedup, regression, or resource change. |
| `antigravity-change-impact` | A user asks what an identified change could break or wants compatibility risks checked before merging. |
| `antigravity-why-from-record` | A user asks why an existing design, tradeoff, threshold, policy, or earlier change was chosen. It traces historical records and separates explicit rationale from inference and current behavior. |

## Install

Copy each skill directory you want to use into Antigravity's global skills directory at `~/.gemini/config/skills/`, preserving its folder name. Antigravity 2.39.0's read-only `GetAllSkills` response confirmed this discovery path and listed all five skills as available. Antigravity loads each skill's full instructions on demand. For customization discovery, precedence, or plugin management, use Antigravity's built-in `agy-customizations` and `plugin` skills.

## Scope

`antigravity-bug-fix` adapts pstack's evidence-led workflow through reproducible observations, behavior-level regression checks, and focused changes using the target project's existing tools. [Source at the reviewed pstack revision](https://github.com/cursor/plugins/blob/ecaecf2a4bcdf75d2e0ebfcd3a20dcdbcb2320a8/pstack/skills/poteto-mode/playbooks/bug-fix.md).

`antigravity-performance-evidence` adapts pstack's performance investigation and benchmark review methods. It checks that the measured work occurred, compares relevant runtime conditions and output correctness, identifies a supported limiter, and connects local measurements to the user-facing path. It reports faster, slower, no measurable difference, inconclusive, or failed according to the measurements and correctness evidence. Sample size and instrumentation follow the decision and the project's available tools. Sources at the reviewed pstack revision include the [performance issue playbook](https://github.com/cursor/plugins/blob/faa9c56d0f8034ef75948c7f0dc411ff2d950251/pstack/skills/poteto-mode/playbooks/perf-issue.md) and [benchmark checklist](https://github.com/cursor/plugins/blob/faa9c56d0f8034ef75948c7f0dc411ff2d950251/pstack/skills/benchmark-checklist/SKILL.md).

`antigravity-change-impact` adapts pstack's evidence-led change-risk review. It follows the few downstream boundaries that could invalidate a change, selects the safety assumptions that matter, and checks them against executable behavior when possible. It complements the defect, performance, delivery, and historical-rationale workflows while leaving requested product implementation to Antigravity's built-in workflow. Source at the reviewed pstack revision is the [`blast-radius` skill](https://github.com/cursor/plugins/blob/faa9c56d0f8034ef75948c7f0dc411ff2d950251/pstack/skills/blast-radius/SKILL.md). The retained upstream license and copyright are recorded in [the license notice](notices/LICENSE-pstack.txt).

`antigravity-why-from-record` adapts the read-only rationale investigation in pstack's `why` skill at [commit faa9c56](https://github.com/cursor/plugins/blob/faa9c56d0f8034ef75948c7f0dc411ff2d950251/pstack/skills/why/SKILL.md). It follows repository history, cites the records, and distinguishes an author's stated reason from inference. Cursor-specific invocation metadata is not included. The pstack MIT license and copyright notice are retained in [the license notice](notices/LICENSE-pstack.txt).

Each skill activates on demand for its stated task.

## License

MIT. See [LICENSE](LICENSE). The adapted pstack method retains its upstream license and copyright in [notices/LICENSE-pstack.txt](notices/LICENSE-pstack.txt).
