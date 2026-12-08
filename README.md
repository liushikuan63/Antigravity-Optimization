# Antigravity Delivery Evidence

This repository contains one on-demand Antigravity skill for checking whether a task's completion claims are supported by the implementation and the evidence available for that task.

The skill compares the requested outcome with Antigravity's Plan, Files Changed, Walkthrough, and relevant Browser or Artifact results. It helps distinguish user-visible results, technical checks, and compatibility evidence, then reports what is verified and what remains unverified.

## Install

Copy `skills/antigravity-delivery-evidence` into Antigravity's global skills directory at `~/.gemini/config/skills/antigravity-delivery-evidence`. For customization discovery, precedence, or plugin management, use Antigravity's built-in `agy-customizations` and `plugin` skills.

## Scope

The skill is for auditing Antigravity task delivery and evidence. It does not add always-on rules, hooks, MCP servers, or plugins.

## License

MIT. See [LICENSE](LICENSE).
