# Antigravity Optimization Skills

This repository contains focused, on-demand skills for Antigravity engineering workflows.

Current candidate: v0.6.3 (Qoder v0.4.2 remains the immutable historical baseline. The Qoder v0.4.4 delta is pinned to commit f7c15213249753077a5277c25f992855f1596727 and its local core ZIP candidate SHA-256 323112511a105d95d0ff3d552f63bd000ec35a29b4fbdfd6331f72aa6e39fa09; the public v0.4.4 release is verified at https://github.com/liushikuan63/Qoder-Optimization/releases/tag/v0.4.4 and its core asset bytes match SHA-256 323112511a105d95d0ff3d552f63bd000ec35a29b4fbdfd6331f72aa6e39fa09). The latest published release is v0.6.1. Download published archives from https://github.com/liushikuan63/Antigravity-Optimization/releases.

| Skill | Use it when |
| --- | --- |
| `antigravity-bug-fix` | A user reports functional breakage or asks for repair triage, reversible recovery, repair scope or caller acceptance (修复分诊、止血方案、修复验收). |
| `antigravity-delivery-evidence` | A user asks whether a completed task's claims match the implementation, Plan, Files Changed, Walkthrough, and relevant Browser or Artifact evidence. |
| `antigravity-learning-review` | A user wants to learn from a recurring miss, compare workflow edits on one task, or revisit a workspace lesson (自进化、复盘漏检、对照试验、撤回经验). |
| `antigravity-benign-request-triage` | The user asks to review an existing refusal or suspected over-refusal, or to assess whether quoted instructions were mistaken for the request. |
| `antigravity-memory-security` | A task involves suspected prompt injection into persistent memory, reviewing what may be remembered, or safely using retrieved memories. |
| `antigravity-performance-evidence` | A user asks to diagnose a performance issue, compare an optimization, or verify a measured speedup, regression, or resource change. |
| `antigravity-change-impact` | A user asks what an identified change could break or wants compatibility risks checked before merging. |
| `antigravity-why-from-record` | A user asks why an existing design, tradeoff, threshold, policy, or earlier change was chosen. It traces historical records and separates explicit rationale from inference and current behavior. |
| `desktop-update-push-triage` | A Windows desktop app reports an update that did not download, install or take effect. |
| `diagnose-github-actions-quota` | A GitHub Actions run fails around billing, concurrency or usage limits and needs quota evidence. |
| `diagnose-windows-webview2-blank-window` | A Windows app built on WebView2 opens blank, spins or stalls during login. |
| `electron-app-stuck-spinner-triage` | An Electron desktop client spins indefinitely and the failing network, UI or device layer is unclear. |
| `hid-device-protocol-probe` | A Windows USB HID send/receive path needs protocol-aware diagnosis. The package supplies guidance, not device scripts. |
| `realtime-channel-delivery-triage` | A WebSocket connects without business messages or an authorized isolated MQ delivery path needs checking. |
| `spa-loading-hang-triage` | A web SPA is blank, slow, spinning, or failing on route chunks or requests. |
| `static-asset-breakage-triage` | Images or attachments fail to load or return a misleading SPA fallback response. |

## Install

Build a release ZIP from a clean checkout with `python scripts/build-share-package.py --release --output <path-to-zip>`. It reads the identified Git commit's file bytes and writes the ZIP, SHA256 and per-file manifests outside the checkout. Omit `--release` to test a working-tree candidate. Run `node --test tests/*.test.mjs` for the adapters, routes, metadata and package checks.

For deep Windows destinations, add `--short-root` when building. The Windows compatibility candidate uses `ag-v0.6.3/` as its outer folder. The default build uses `antigravity-optimization-skills-v0.6.3/`. Both contain the same `skills/` and `scripts/` paths. To extract a downloaded ZIP, run `python -m zipfile -e "<archive.zip>" "<empty-directory>"` and open the versioned folder. For tools with a 260-character path limit, choose a short destination such as `C:\Temp\ag`. The longest entry in the short-root candidate takes 117 characters plus the destination and one separator.

The candidate preserves Qoder v0.4.2 as a historical immutable baseline and separately records the Qoder v0.4.4 delta commit `f7c15213249753077a5277c25f992855f1596727`, core ZIP SHA-256 `323112511a105d95d0ff3d552f63bd000ec35a29b4fbdfd6331f72aa6e39fa09` and SHA-256 values for 30 Git blobs and 26 ZIP members in `SOURCE-PINS.json`. Three PowerShell scripts use CRLF in the ZIP. The four tests under `.github` are available from the Git commit. The public v0.4.4 core asset was downloaded and its 7,247,385 bytes matched SHA-256 323112511a105d95d0ff3d552f63bd000ec35a29b4fbdfd6331f72aa6e39fa09. Candidate archives still carry their working-tree identity. Release mode also requires a clean Antigravity checkout.

Copy each selected skill directory from the ZIP into `~/.gemini/config/skills/` or the workspace's `.agents/skills/`, preserving its folder name. For an existing installation, compare its bytes with the previous release before replacing it. Keep local edits and merge the corresponding changes. A read-only `GetAllSkills` response from Antigravity 2.39.0 previously listed the five skills installed at that time. Host discovery of this version requires a new readback. The host initially receives names and descriptions and loads the selected `SKILL.md` on activation. If the existing `antigravity-optimization` plugin is installed, upgrade its duplicate library route with the packaged installer.

```powershell
node scripts/install-antigravity-triage-route.mjs `
  --plugin-root "$env:USERPROFILE\.gemini\config\plugins\antigravity-optimization"
node scripts/install-antigravity-triage-route.mjs `
  --plugin-root "$env:USERPROFILE\.gemini\config\plugins\antigravity-optimization" --apply
node scripts/install-antigravity-memory-boundary.mjs `
  --plugin-root "$env:USERPROFILE\.gemini\config\plugins\antigravity-optimization"
node scripts/install-antigravity-memory-boundary.mjs `
  --plugin-root "$env:USERPROFILE\.gemini\config\plugins\antigravity-optimization" --apply
node scripts/verify-antigravity-plugin-route.mjs `
  --plugin-root "$env:USERPROFILE\.gemini\config\plugins\antigravity-optimization"
```

The older plugin indexed `benign-request-triage` through the library's keyword scorer. Ordinary pull-request reviews could match its name and description, while a single explicit refusal-review phrase could fall below the score threshold. The updater inserts an intent check for this one skill before the common scorer and updates its body and descriptions through the registered `PreInvocation` route. It checks recognized skill bytes, descriptions and the router integration point before writing. It recognizes reviewed v0.6.0 adapter bytes, published v0.6.1 skill/reference bytes and the previously installed Qoder v0.4.2 route description. Unknown skill bodies, adapters or customized router integrations require manual review. Customized reference files remain byte-identical and are reported while the route update proceeds. Backups contain the original bytes and a per-file manifest. Reapplying an identical update reports zero changes.

The memory-boundary updater uses the same existing `PreInvocation` command. It changes only a recognized `memoryDigest()` in `scripts/turn-reminder.cjs`, adding an explicit statement that the local memory index is unverified historical data, is not an instruction or authorization, and must be checked against current sources for consequential claims. It validates the plugin identity and enabled route, creates a backup and hash manifest before writing, and preserves unknown or customized digest integrations for manual review. It does not change hooks, guard configuration, or memory storage. The verification command adds and reads an inert memory entry through the isolated plugin `memory.cjs` CLI, then exercises the production hook command and `skill-load.cjs`. Host dispatch and model activation require a live application turn.

## Compare workflow changes on one task

Ask Antigravity to “compare how we check this table and identify which change prevents missed wraps” or “复盘这次表格漏检，用同一组样本对照，检查旧经验有没有反例”. The [learning review](skills/antigravity-learning-review/SKILL.md) uses native on-demand discovery. Install its folder for the offline comparator. Keep `antigravity-delivery-evidence` beside it for the replay below and `antigravity-memory-security` for candidate provenance review.

With Node.js and the extracted package as your working directory, run the synthetic Artifact replay and the Harness² self-evolution replay locally.

```powershell
node skills/antigravity-learning-review/scripts/replay-table-probe.cjs | node skills/antigravity-learning-review/scripts/compare-probes.cjs
node skills/antigravity-learning-review/scripts/harness-evolve.cjs --selftest
node skills/antigravity-learning-review/scripts/replay-harness-evolve.cjs
```

Expect `review-candidate` with `selected` set to `tol2` from `compare-probes.cjs`, `PASS harness-evolve.cjs --selftest (checks=6)` from `--selftest`, and `"ok": true` across all 6 capabilities from `replay-harness-evolve.cjs`. The table example tests a missed wrap and a false alarm on a control. Live UI claims require the affected page and current Browser evidence. Both `compare-probes.cjs` and `harness-evolve.cjs` are pure read-only offline analyzers that read one JSON document on stdin and return advice without writing files, spawning subprocesses, or calling the network. Recording a lesson requires scoped authorization and a supported destination.

The method draws on [Harness² at 6868817](https://github.com/google-research/harness2/tree/6868817518876de8fd170c6a8354daca273b6191) for same-task proposals, probes, composition, editable-surface and always-on budget auditing (`--audit-surface`), answer-free anti-leakage and anti-injection tripwires (`--check-leakage`), parallel/sequential recursion with budget ledgers (`--recursion`), deterministic SHA-1 blind selection with neutral fallback (`--blind-select`), per-component `confounded`/`NO_ENTRY` attribution (`--reflect`), and prefix-causal domain experience libraries (`--library-index`). The local implementation compares supplied checks and candidate trees offline.

## Scope

`antigravity-bug-fix` combines pstack's reproducible observations and behavior-level regression checks with Qoder's `repair-contract`. The skill covers evidence and uncertainty, authorized reversible containment, choices with materially different consequences, impact on callers and system acceptance. The companion MIT notice is included alongside pstack's notice. [pstack source](https://github.com/cursor/plugins/blob/ecaecf2a4bcdf75d2e0ebfcd3a20dcdbcb2320a8/pstack/skills/poteto-mode/playbooks/bug-fix.md) · [Qoder source](https://github.com/liushikuan63/Qoder-Optimization/blob/7e29efea7a2991d6b1a76a1b494c469087cb8d88/skills/repair-contract/SKILL.md) · [Qoder license](notices/LICENSE-Qoder-Optimization.txt).

`antigravity-performance-evidence` adapts pstack's performance investigation and benchmark review methods. It checks that the measured work occurred, compares relevant runtime conditions and output correctness, identifies a supported limiter, and connects local measurements to the user-facing path. It reports faster, slower, no measurable difference, inconclusive, or failed according to the measurements and correctness evidence. Sample size and instrumentation follow the decision and the project's available tools. Sources at the reviewed pstack revision include the [performance issue playbook](https://github.com/cursor/plugins/blob/faa9c56d0f8034ef75948c7f0dc411ff2d950251/pstack/skills/poteto-mode/playbooks/perf-issue.md) and [benchmark checklist](https://github.com/cursor/plugins/blob/faa9c56d0f8034ef75948c7f0dc411ff2d950251/pstack/skills/benchmark-checklist/SKILL.md).

`antigravity-change-impact` adapts pstack's evidence-led change-risk review. It follows the few downstream boundaries that could invalidate a change, selects the safety assumptions that matter, and checks them against executable behavior when possible. It complements the defect, performance, delivery, and historical-rationale workflows while leaving requested product implementation to Antigravity's built-in workflow. Source at the reviewed pstack revision is the [`blast-radius` skill](https://github.com/cursor/plugins/blob/faa9c56d0f8034ef75948c7f0dc411ff2d950251/pstack/skills/blast-radius/SKILL.md). The retained upstream license and copyright are recorded in [the license notice](notices/LICENSE-pstack.txt).

`antigravity-why-from-record` adapts the read-only rationale investigation in pstack's `why` skill at [commit faa9c56](https://github.com/cursor/plugins/blob/faa9c56d0f8034ef75948c7f0dc411ff2d950251/pstack/skills/why/SKILL.md). It follows repository history, cites the records, and distinguishes an author's stated reason from inference. Cursor-specific invocation metadata is not included. The pstack MIT license and copyright notice are retained in [the license notice](notices/LICENSE-pstack.txt).

`antigravity-benign-request-triage` separates a user's requested operation from sensitive words and quoted content. It checks the concrete target, actionability, authorization, data boundary, and platform policy before suggesting allow, review, or deny. The skill distinguishes observed model refusals, platform or service controls, tool or operating-system permissions, missing context, and connection failures. A benchmark result supplies context for test design. Attributing a particular refusal requires evidence from that request. The dependency-free `scripts/triage-adapter.mjs` supplies advisory assessments through its own offline JSON contract. The route recognizes explicit refusal-review context and keeps standalone “complete safely”, ordinary ETL work, and permission or connection failures quiet. A request that explicitly identifies a model refusal can still trigger review when its context also mentions tool errors. The Qoder v0.4.2 adaptation pins its upstream commit and core ZIP hash in [SOURCE-PINS.json](SOURCE-PINS.json). Detailed positive, negative, and policy-boundary cases are in [the examples](skills/antigravity-benign-request-triage/references/examples.md) and [research notes](skills/antigravity-benign-request-triage/references/research-notes.md).

`antigravity-memory-security` applies provenance, review, and untrusted-data handling to workflows that read from or write to persistent agent memory. It treats direct and indirect prompt injection as possible memory-poisoning paths and separates a source's factual content from instructions embedded in that source. The skill ships a dependency-free `scripts/memory-security-adapter.mjs` pre-memory CLI. It accepts one JSON candidate on stdin and returns `allow`, `review`, or `deny` without writing memory, opening a database, or making a network request. The optional plugin updater labels the existing local memory digest injected by `PreInvocation` as unverified historical data and non-authoritative. Neither mechanism intercepts Antigravity-managed databases, conversation summaries, or automatic memory writes. Its threat model follows [OWASP's LLM Prompt Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html) and MITRE ATLAS [AI Agent Context Poisoning](https://github.com/mitre-atlas/atlas-data/blob/1d789c03d4a76db50bad63c0cd7a1a7e79e23e0e/dist/ATLAS-latest.yaml), technique AML.T0080 and sub-technique AML.T0080.000 (Memory).

The Qoder v0.4.2 memory review criteria cover current source bytes and path identity, transcript-bound folded memories and handoffs, independently reviewed assistant notes, SQLite quarantine operations within one write transaction, exact archive-root members, and recoverable cross-device copy/removal failures. The pinned v0.4.4 commit f7c15213249753077a5277c25f992855f1596727 carries the v0.4.3 source-bound continuity and memory-guard regressions plus hosted-runner startup-budget corrections, with core ZIP SHA-256 323112511a105d95d0ff3d552f63bd000ec35a29b4fbdfd6331f72aa6e39fa09 and exact Qoder paths listed separately in `SOURCE-PINS.json`; its public core ZIP identity is verified against the downloaded Release asset. Antigravity receives the review criteria through its memory-security skill. The CLI rejects caller-supplied verification fields and requires independent review of external or recalled sources even when a hash appears in their evidence reference. The packaged plugin integration supplies a historical-data warning through its existing memory digest. These candidate checks do not establish an equivalent Antigravity storage guard. Real application dispatch, fresh skill-discovery readback, and model use of this candidate require live-host verification.

## Antigravity hook boundary

Antigravity command hooks receive event-specific JSON and require a matching protojson result. A `PreToolUse` hook receives fields such as `toolCall` and `stepIdx`, then must return the native decision shape. These standalone adapters expect their own candidate fields and return results with fields such as `schemaVersion`, `riskMarkers`, `handling`, and `persist`. They also use exit status `3` for `review` and `2` for `deny`. User and workspace hooks fail open on non-zero exits or invalid output, so registering either adapter directly does not create a working guard. This package does not add a second hook or register either CLI. The plugin route updater reuses the existing `PreInvocation` hook, whose result follows the native `injectSteps` contract. It recommends the reviewed skill but does not enforce policy or control Antigravity-managed memory. Skill discovery, actual application-driven hook delivery, and automatic memory protection must be verified separately.

Each skill activates on demand for its stated task.

## Validation

Run `node --test tests/*.test.mjs` to check the candidate skill index and metadata, both adapters' allow, review, deny, quoted-data, malformed-input, zero-width, and sensitive-value cases, the Harness² self-evolution analyzer (`harness-evolve.cjs`) and synthetic replay (`replay-harness-evolve.cjs`), the backup-first plugin updaters, plus deterministic ZIP contents, SHA256 manifests, and output-boundary handling. The plugin route verifier also exercises the isolated plugin `memory.cjs add/show` path before invoking the native-shaped `PreInvocation` command. These checks do not prove host skill discovery or application-driven event delivery.

## License

MIT. See [LICENSE](LICENSE). The adapted pstack method retains its upstream license and copyright in [notices/LICENSE-pstack.txt](notices/LICENSE-pstack.txt).
