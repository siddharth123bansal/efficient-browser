# efficient-browser
A personal Claude Code Agent Skill for reducing browser automation context costs, not disabling browser capabilities. Uses HTTP first, then existing tests, batched Playwright scripts, CLI exploration, targeted DevTools, and the Claude Chrome extension last. No extra MCP server. One dependency in production; Node.js 22+; Windows 11 and Ubuntu, npm (pnpm application repos are supported).

**Installation:** clone this public repository or download and extract its [source ZIP](https://github.com/siddharth123bansal/efficient-browser/archive/refs/heads/main.zip). No GitHub sign-in is required to clone the public repo. Claude Code recognizes SKILL.md in the personal skill directory; no settings or other skills are altered. Node 22+, npm and Claude Code installed.

### Windows PowerShell
```powershell
git clone https://github.com/siddharth123bansal/efficient-browser.git
cd efficient-browser
.\install.ps1 -InstallCli
```
If PowerShell policy blocks local scripts, inspect it and use your organization's approved method (do not disable policy globally). Installer defaults to %USERPROFILE%\.claude\skills\efficient-browser, honors CLAUDE_CONFIG_DIR, installs locked dependencies and Chromium. -InstallCli installs the pinned CLI only if not already present; omit if unused. -SkipBrowser only when compatible browser installed (set EFFICIENT_BROWSER_EXECUTABLE to an absolute path, or use channel:"chrome"). For pnpm users the app can stay on pnpm; the skill uses its npm lockfile separately.

### Ubuntu
```bash
git clone https://github.com/siddharth123bansal/efficient-browser.git
cd efficient-browser
bash install.sh --install-cli
```
Default ~/.claude/skills/efficient-browser; honors CLAUDE_CONFIG_DIR. On Ubuntu Chromium may need OS packages: from installed skill directory, run `npm exec -- playwright install-deps chromium` with approved privileges if required. Installer won't overwrite an existing skill; back up/rename just that skill first. A failed install cleans only its own staging directory. Installers never edit Claude settings.

### Verify and use (CLI / VS Code)
Restart Claude Code or run /reload-skills if available. In Claude Code, /skills lists loaded personal skills. Open any app repo and type **/efficient-browser test login on http://localhost:3000**. The description enables automatic activation for relevant tasks; Claude chooses skills, so explicitly invoke when needed. VS Code extension uses the same Claude Code personal skill directory. Test with /efficient-browser and check that the skill's path is present. No automatic tool grants.
```powershell
node "$HOME\.claude\skills\efficient-browser\scripts\check-install.mjs"
node "$HOME\.claude\skills\efficient-browser\scripts\api-request.mjs" .\request.json
```
```bash
node "$HOME/.claude/skills/efficient-browser/scripts/check-install.mjs"
node "$HOME/.claude/skills/efficient-browser/scripts/run-workflow.mjs" ./workflow.json
```
Adjust path for CLAUDE_CONFIG_DIR. If CLI was omitted, optional official `npm install -g @playwright/cli@0.1.27`. The CLI may need its own compatible browser: run `playwright-cli install-browser chromium` if prompted. To install browser manually: in skill directory `npm exec -- playwright install chromium`. With an existing compatible Chrome, specify channel:"chrome" in workflow; check-install validates bundled browser or EFFICIENT_BROWSER_EXECUTABLE but not channel installation.

### Examples
Adapt one JSON file under examples/ to your own locators/URL and test account. No example sends real data by default other than to your locally running app. User sets TEST_EMAIL and TEST_PASSWORD in shell/secret manager before login. Never type credentials into Claude/chat or commit them.
- HTTP & GraphQL status/JSON: scripts/api-request.mjs.
- UI, table, modal, upload, network, viewport: scripts/run-workflow.mjs; see [schema](references/workflow.md).
- Dedicated Chromium profile, auth reuse, loopback CDP and privacy: [security](references/security.md).
- Modes and decision flow: [strategy](references/browser-strategy.md). Framework details: [debugging](references/debugging-guide.md).
- CLI fallback: [commands](references/playwright-commands.md). Higher-level workflows should use existing Playwright Test specs.

### Tests & benchmark
From checkout (not necessary for use):
```bash
npm ci --ignore-scripts
npm exec -- playwright install chromium
npm test
npm run test:browser
npm run benchmark
```
The benchmark uses local fixture data, not real sites. Read [results](benchmarks/REPORT.md). Output-size estimates are not actual Claude tokens. Real Chrome extension usage varies; no guaranteed savings. Windows installer reviewed but requires running on Windows for full verification. [GitHub Actions](https://github.com/siddharth123bansal/efficient-browser/actions/runs/52988929298) verified all 16 original tests on Windows and Ubuntu.

### Uninstall/update
Remove only the installed efficient-browser directory after confirming the path. On Windows: `Remove-Item -LiteralPath "$HOME\.claude\skills\efficient-browser" -Recurse`. On Ubuntu: `rm -r -- "$HOME/.claude/skills/efficient-browser"`. If using CLAUDE_CONFIG_DIR adjust path. Restart/reload Claude. Private state in ~/.efficient-browser is not deleted by uninstall; remove specific expired states/profiles/artifacts separately. Optional CLI uninstall `npm uninstall -g @playwright/cli` only if not used elsewhere. Never remove other skills/settings. For upgrade, rename existing directory out of skills before reinstalling; review new version.

### Official references (checked December 31, 2026)
- [Claude Code Agent Skills](https://code.claude.com/docs/en/skills), [permissions](https://code.claude.com/docs/en/permissions), [Agent Skills specification](https://agentskills.io/specification).
- [Playwright CLI](https://github.com/microsoft/playwright-cli), [Playwright Test](https://playwright.dev/docs/intro), [authentication](https://playwright.dev/docs/auth), [API testing](https://playwright.dev/docs/api-testing), [browser connection](https://playwright.dev/docs/api/class-browsertype), [Chrome remote debugging](https://developer.chrome.com/blog/remote-debugging-port).

### License
The project's original code and documentation are licensed under the [MIT License](LICENSE). Third-party dependencies remain subject to their own licenses. The GitHub repository is public; npm publishing remains disabled.

### Community and responsible use
- [Code of Conduct](CODE_OF_CONDUCT.md): standards for participation, confidential reporting and fair moderation.
- [Responsible Use](RESPONSIBLE_USE.md): permission, privacy, safety and truthful verification guidelines for automation. These guidelines do not add restrictions to the MIT license.
