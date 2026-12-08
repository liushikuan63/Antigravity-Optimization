# Antigravity Optimization Skills

This repository contains focused, on-demand skills for Antigravity engineering workflows.

| Skill | Use it when |
| --- | --- |
| `antigravity-bug-fix` | A user reports incorrect or failing existing software behavior and asks for a repair. It guides reproduction, root-cause investigation, behavior-level regression checks, and verification on the affected runtime surface. |
| `antigravity-delivery-evidence` | A user asks whether a completed task's claims match the implementation, Plan, Files Changed, Walkthrough, and relevant Browser or Artifact evidence. |
| `antigravity-why-from-record` | A user asks why an existing design, tradeoff, threshold, policy, or earlier change was chosen. It traces historical records and separates explicit rationale from inference and current behavior. |

## Install

Copy each skill directory you want to use into Antigravity's global skills directory at `~/.gemini/config/skills/`, preserving its folder name. Antigravity discovers global skills from that location and loads their full instructions on demand. For customization discovery, precedence, or plugin management, use Antigravity's built-in `agy-customizations` and `plugin` skills.

## Scope

`antigravity-bug-fix` adapts pstack's evidence-led workflow through reproducible observations, behavior-level regression checks, and focused changes using the target project's existing tools. [Source at the reviewed pstack revision](https://github.com/cursor/plugins/blob/ecaecf2a4bcdf75d2e0ebfcd3a20dcdbcb2320a8/pstack/skills/poteto-mode/playbooks/bug-fix.md).

`antigravity-why-from-record` adapts the read-only rationale investigation in pstack's `why` skill at [commit faa9c56](https://github.com/cursor/plugins/blob/faa9c56d0f8034ef75948c7f0dc411ff2d950251/pstack/skills/why/SKILL.md). It follows repository history, cites the records, and distinguishes an author's stated reason from inference. Cursor-specific invocation metadata is not included. The pstack MIT license and copyright notice are retained in [the license notice](notices/LICENSE-pstack.txt).

Each skill activates on demand for its stated task.

## License

MIT. See [LICENSE](LICENSE). The adapted pstack method retains its upstream license and copyright in [notices/LICENSE-pstack.txt](notices/LICENSE-pstack.txt).
