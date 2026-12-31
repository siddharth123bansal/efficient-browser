#!/usr/bin/env bash
set -euo pipefail
install_cli=0
skip_browser=0
for arg in "$@"; do
  case "$arg" in --install-cli) install_cli=1;; --skip-browser) skip_browser=1;; *) echo "Unknown option: $arg" >&2; exit 2;; esac
done
node -e 'if(+process.versions.node.split(".")[0]<22)process.exit(1)' || { echo 'Node.js 22+ required.' >&2; exit 1; }
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
parent="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/skills"
dest="$parent/efficient-browser"
if [[ -e "$dest" || -L "$dest" ]]; then echo "Already exists: $dest. Back up or rename ONLY that skill first." >&2; exit 1; fi
mkdir -p -- "$parent"
stage="$(mktemp -d "$parent/.efficient-browser-stage-XXXXXXXX")"
trap 'rm -rf -- "$stage"' EXIT
for file in SKILL.md README.md LICENSE CODE_OF_CONDUCT.md RESPONSIBLE_USE.md package.json package-lock.json .gitignore install.ps1 install.sh scripts references examples tests benchmarks; do cp -R -- "$root/$file" "$stage/"; done
(
  cd "$stage"
  npm ci --omit=dev --ignore-scripts --no-audit --no-fund
  if [[ "$skip_browser" == 0 ]]; then node node_modules/playwright/cli.js install chromium; fi
  if [[ "$install_cli" == 1 ]]; then
    if command -v playwright-cli >/dev/null; then echo 'Existing Playwright CLI retained.'; else npm install -g @playwright/cli@0.1.27; fi
  fi
)
# GNU mv -T -n refuses to replace an existing destination (including a racing installer).
mv -T -n -- "$stage" "$dest"
if [[ -e "$stage" ]]; then echo 'Destination exists; not overwriting.' >&2; exit 1; fi
echo "Installed: $dest"
echo 'Restart Claude Code or run /reload-skills if supported; then /efficient-browser.'
