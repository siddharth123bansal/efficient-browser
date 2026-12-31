[CmdletBinding()]
param([switch]$InstallCli,[switch]$SkipBrowser)
$ErrorActionPreference = 'Stop'
$version = (& node -p "Number(process.versions.node.split('.')[0])")
if ($LASTEXITCODE -ne 0 -or [int]$version -lt 22) { throw 'Node.js 22+ required.' }
$root = $PSScriptRoot
$claude = if ($env:CLAUDE_CONFIG_DIR) { $env:CLAUDE_CONFIG_DIR } else { Join-Path $HOME '.claude' }
$parent = Join-Path $claude 'skills'
$dest = Join-Path $parent 'efficient-browser'
if (Test-Path -LiteralPath $dest) { throw "Already exists: $dest. Back up or rename ONLY that skill before installing. No files overwritten." }
New-Item -ItemType Directory -Force -Path $parent | Out-Null
$stage = Join-Path $parent ('.efficient-browser-stage-' + [guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $stage | Out-Null
try {
  foreach ($file in @('SKILL.md','README.md','LICENSE','CODE_OF_CONDUCT.md','RESPONSIBLE_USE.md','package.json','package-lock.json','.gitignore','install.ps1','install.sh','scripts','references','examples','tests','benchmarks')) {
    Copy-Item -LiteralPath (Join-Path $root $file) -Destination $stage -Recurse -Force
  }
  Push-Location $stage
  try {
    & npm.cmd ci --omit=dev --ignore-scripts --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw 'npm ci failed.' }
    if (-not $SkipBrowser) {
      & node 'node_modules/playwright/cli.js' install chromium
      if ($LASTEXITCODE -ne 0) { throw 'Browser install failed. Fix network/dependencies or use -SkipBrowser with an installed supported browser.' }
    }
    if ($InstallCli) {
      if (Get-Command playwright-cli -ErrorAction SilentlyContinue) { Write-Host 'Existing Playwright CLI retained.' }
      else { & npm.cmd install -g '@playwright/cli@0.1.27'; if ($LASTEXITCODE -ne 0) { throw 'Global Playwright CLI install failed.' } }
    }
  } finally { Pop-Location }
  if (Test-Path -LiteralPath $dest) { throw 'Destination created concurrently; not overwriting.' }
  Move-Item -LiteralPath $stage -Destination $dest
  Write-Host "Installed: $dest"
  Write-Host 'Restart Claude Code or run /reload-skills if supported, then /efficient-browser.'
} finally {
  if (Test-Path -LiteralPath $stage) { Remove-Item -LiteralPath $stage -Recurse -Force }
}
