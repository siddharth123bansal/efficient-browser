# Official Playwright CLI (no duplicate MCP)
Use project CLI when already installed; otherwise install globally once with npm install -g @playwright/cli@0.1.27 (or an explicitly reviewed version). Run `playwright-cli install-browser chromium` if the CLI needs its browser. The skill's package pins Playwright and has a dev CLI only for benchmark; the global CLI is optional.

```bash
playwright-cli --help
playwright-cli -s=eb-dev open http://localhost:3000
playwright-cli -s=eb-dev find "Sign in"
playwright-cli -s=eb-dev eval "document.title"
playwright-cli -s=eb-dev click e15
playwright-cli -s=eb-dev close
```
Refs are examples only; use the fresh targeted find result. A CLI session opened by you may be closed by you; don't call close-all or detach --close-tabs on user browsers. Session can persist with open --persistent or --profile=<dedicated private path>; use --headed for manual interactions. Command output may link to a small diff or snapshot file; don't read a whole tree unless needed. Use find --regex "..." if necessary. Inspect CLI --help <command> when version differs. For known flows use one run-code --filename=<trusted local JS> or the workflow runner; do not duplicate CLI implementation.
For network/errors the CLI supports console, requests/request, but may output sensitive text; prefer filtered runner diagnostics or existing test logs, and save/restrict output locally. For existing browser attachments consult official session guide and obtain user authorization.
- [Official Playwright CLI](https://github.com/microsoft/playwright-cli)
- [Session management](https://github.com/microsoft/playwright-cli/blob/main/skills/playwright-cli/references/session-management.md)
- [Playwright Test](https://playwright.dev/docs/intro)
