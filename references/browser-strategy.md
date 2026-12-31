# Task routing and budget
1. HTTP: direct request for health, status, JSON shape and GraphQL. Existing project integration tests for cookie sessions or multipart.
2. Existing isolated tests: filter the relevant spec and test name, use dot/line reporter. Do not rerun entire suite when a narrowly scoped test proves the issue; run full suite if change warrants it.
3. Scripts: use one invocation, combine successful checks, fail fast on relevant failure, use a new workflow only if existing tests can't do it.
4. CLI exploration: use official command with named session, targeted find; inspect fresh refs when required. Batch known actions with CLI run-code or runner.
5. Targeted DevTools: endpoint method/status/resource, console warnings/errors, only relevant lines. A screenshot for exact visual concern, not proof of API correctness.
6. Claude Chrome fallback for supported, authorized tasks that cannot be accomplished otherwise. Do not enable/disable the extension automatically.

Modes: Economy default, 4 KiB JSON/8 events. Standard 8 KiB/20 events, selected screenshot only when explicitly approved. Deep 16 KiB/60 events, explicit trace or screenshot consent; escalate once, not repeatedly. Output limits never imply test success; the exit status distinguishes failure. No guaranteed token savings; benchmark output bytes and elapsed time on synthetic workload. Estimate text tokens as bytes/4 (rough, language dependent), not image tokens or actual Claude metering. Use actual usage UI only when user has access and can measure an equivalent workflow.

When adapting ReST/GraphQL or frontend framework, target behavior. Don't spend effort inspecting unchanged DOM or screenshots after successful steps; don't mask failed assertions to save context. If runtime diagnostics don't give enough evidence, add one narrowly-scoped log or locator, then rerun. If failure requires state, avoid repeating an irreversible action; check persisted outcome first.
