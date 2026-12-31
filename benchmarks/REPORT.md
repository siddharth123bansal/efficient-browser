# Measured benchmark — 2026-12-31

Local synthetic inventory form: input item/quantity, choose category, submit, verify HTTP 201, UI result/table, then independently verify persisted fixture data through HTTP GET in each case. Direct HTTP skips the UI and proves backend behavior only. One cold run each, no network services or Claude API usage. Node 24.24.0 Linux x64, Playwright 1.66.1, CLI 0.1.27. Browser download from the official CDN was blocked with HTTP 403; the test used a compatible alternative local Chromium 158 executable from the npm Chromium package, not an added skill dependency.

| Approach | Correct | Action/tool groups | Screenshots | Returned text bytes | Image bytes | Wall time | Rough text tokens |
|---|---|---:|---:|---:|---:|---:|---:|
| Simulated step-by-step agent | Pass | 6 | 6 | 2,853 | 121,370 | 2,502 ms | 714 |
| Playwright CLI interactive | Blocked | N/A | N/A | N/A | N/A | 6,631 ms (failed) | N/A |
| Batched script | Pass | 1 | 0 | 243 | 0 | 1,563 ms | 61 |
| Direct HTTP (backend only) | Pass | 1 | 0 | 136 | 0 | 36 ms | 34 |

This environment disallows CLI daemon Unix domain socket creation (EPERM); CLI help, installed package and command syntax checked, but actual interactive CLI workflow was not verified. The CLI benchmark returns failed rather than fabricating a successful measurement. Run `npm run benchmark` on the Windows or Ubuntu target with normal browser/CLI support. No sandbox settings were changed.

In this single fixture, batched script returned about 91% less text (243 vs 2,853 bytes), used one versus six simulated agent action groups, took no screenshots, and verified the same UI/backend result. Estimated 61 vs 714 text tokens uses ceil(UTF-8 bytes / 4); image tokens, prompt length, Claude internal reasoning, tool schemas, caches and actual subscription accounting are not measured. CLI stdout measurement excludes referenced snapshot files. Baseline is a deliberately stepwise local simulation, not a measurement of the Claude Chrome extension. Time varies with browser start, CPU, network and workload. No claim of guaranteed savings.

## Validation
- Node unit/API tests: 11 passed.
- Real headless browser integration tests: 5 passed (form submission, network response, table, iframe, dialog, viewport; failure handling; screenshot authorization; synthetic auth reuse; filtered diagnostics and approved screenshot).
- Ubuntu installer tested in an isolated config directory using --skip-browser and the compatible local browser: locked dependency install, installed check-install and refusal to overwrite all passed. Standard browser download was unavailable. Windows installation and Claude skill recognition require verification on the user's PC; GitHub Actions workflow covers Windows/Linux automated tests.
- See raw `results.json` and reproduction `run.mjs`. Actual benchmark is reproducible with Node, Playwright dependencies and installed browser. For CLI, use `playwright-cli install-browser chromium` for its own compatible browser as needed.
