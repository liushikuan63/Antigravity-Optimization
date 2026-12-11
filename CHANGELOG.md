# Changelog

## v0.6.0

- Unpublished candidate based on the tagged v0.5.2 release plus local changes. There is no v0.6.0 tag, GitHub release, or published download asset.
- Add `antigravity-benign-request-triage` for separating sensitive vocabulary from the requested operation, target, authorization, quoted data, and applicable platform policy. Fictional, educational, or engineering labels do not bypass safety boundaries.
- Add the dependency-free `triage-adapter.mjs` advisory preflight. It returns `allow`, `review`, or `deny` without executing requests, writing memory, opening databases, or using the network. It is not registered as a command hook. The existing plugin `PreInvocation` route is reused and verified separately below.
- Add `antigravity-memory-security` for reviewing memory inputs, recording provenance, withholding untrusted instructions from persistent memory, and treating retrieved memories as untrusted data.
- Add the dependency-free `memory-security-adapter.mjs` advisory pre-memory adapter with explicit `allow`, `review`, and `deny` results. Host interception requires an exposed command-hook entry point and explicit invocation. Antigravity command-hook registration and runtime delivery remain unverified.
- Reject common credential-bearing source/scope references before returning provenance metadata.
- Document that the skill does not control Antigravity-managed memory databases, automatic summaries, or automatic memory writes.
- Add a dependency-free structural test for the skill index and release metadata.
- Add positive/negative triage examples and research notes adapted from the companion Qoder benign-request-triage worktree.
- Clarify that the host-neutral adapters do not match Antigravity's lifecycle-specific hook payload and protojson result contract. Direct registration would not provide a working guard.
- Narrow the triage skill's discovery description to explicit refusal-review intent so ordinary tasks that only mention sensitive topics do not activate it.
- Add a backup-first installer for the existing `antigravity-optimization` plugin route. It verifies the registered `PreInvocation` hook, enabled `capability-router`, exact legacy skill path, and unique catalog entries before updating the route body and descriptions.
- Add an isolated native-shaped verification command that invokes the installed plugin's production `turn-reminder.cjs` and checks positive, negative, and follow-up invocation behavior. It does not launch or claim an Antigravity host event.
- Document Antigravity skill discovery roots, progressive disclosure, the route upgrade command, and the native hook output boundary. The route updater reuses the plugin's existing hook and does not register either standalone CLI.
- Exercise native-shaped `PreToolUse` input against both standalone adapters to keep their host-contract mismatch visible. The plugin route verifier separately checks native `PreInvocation` output from the installed plugin script.
- Add a deterministic, standard-library ZIP builder with source commit/dirty metadata, package file hashes, archive integrity checks, and adjacent SHA256 manifests. Host skill discovery and runtime routing remain pending.
- Extend candidate checks for routing cues, reference presence, native hook boundaries, repeatable ZIP bytes, package contents, manifests, and output-path rejection. Antigravity-driven event delivery and fresh skill-discovery readback remain pending.
