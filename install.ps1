<#
.SYNOPSIS
  Installs the Website Studio skill for Claude Code, then what it needs: Node.js 22+ and a browser
  (usually there already).

.EXAMPLE
  # One line, from any PowerShell window:
  irm https://raw.githubusercontent.com/farukEncoded/claude-website-studio/main/install.ps1 | iex

  # From a clone, only show what would happen:
  powershell -ExecutionPolicy Bypass -File install.ps1 -PlanOnly
#>
param(
  [switch]$PlanOnly,         # show what would be installed; change nothing
  [switch]$SkillOnly,        # copy the skill only; it says what is missing the first time you use it
  [string[]]$Target = @(),   # more skills folders to install into (for other agents)
  [switch]$NoClaude,         # skip ~/.claude/skills (use with -Target)
  [string]$Repo = 'farukEncoded/claude-website-studio',
  [string]$Ref = 'main'      # branch or tag to install
)

function Install-WebsiteStudio {
  $ErrorActionPreference = 'Stop'
  $ProgressPreference = 'SilentlyContinue'
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

  Write-Host 'Website Studio installer (Windows)'
  $tmp = $null
  try {
    # 1. Find the skill: this clone, or a fresh download of the repo.
    $src = $null
    if ($PSScriptRoot -and (Test-Path (Join-Path $PSScriptRoot 'skills\website-studio\SKILL.md'))) {
      $src = Join-Path $PSScriptRoot 'skills\website-studio'
    } else {
      $tmp = Join-Path ([IO.Path]::GetTempPath()) ('website-studio-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
      New-Item -ItemType Directory -Force $tmp | Out-Null
      $zip = Join-Path $tmp 'src.zip'
      Write-Host "> Downloading $Repo ($Ref)"
      $url = "https://github.com/$Repo/archive/$Ref.zip"
      try { Invoke-WebRequest -UseBasicParsing $url -OutFile $zip }
      catch { throw "Could not download $url ($($_.Exception.Message)). Check the repo name and your connection." }
      Expand-Archive $zip -DestinationPath $tmp -Force
      $root = Get-ChildItem $tmp -Directory | Select-Object -First 1
      if ($root) { $src = Join-Path $root.FullName 'skills\website-studio' }
      if (-not $src -or -not (Test-Path (Join-Path $src 'SKILL.md'))) { throw "The download did not contain skills/website-studio." }
    }

    # 2. Copy it into each skills folder (replacing an older Website Studio, never anything else).
    $dirs = @()
    if (-not $NoClaude) { $dirs += (Join-Path $HOME '.claude\skills') }
    foreach ($t in $Target) { if ($t) { $dirs += $t.Split(',') | Where-Object { $_ } } }
    if (-not $dirs) { throw 'Nowhere to install: drop -NoClaude or give -Target <skills folder>.' }
    $installed = @()
    Write-Host '> Skill'
    foreach ($dir in $dirs) {
      $dir = [Environment]::ExpandEnvironmentVariables($dir.Trim())
      if ($dir -eq '~' -or $dir.StartsWith('~\') -or $dir.StartsWith('~/')) { $dir = $HOME + $dir.Substring(1) }
      $dest = Join-Path $dir 'website-studio'
      if (Test-Path $dest) {
        $md = Join-Path $dest 'SKILL.md'
        $ours = (Test-Path $md) -and (Select-String -Path $md -Pattern '^name: website-studio\s*$' -Quiet)
        if (-not $ours) { throw "$dest already exists and is not Website Studio. Move it away, then run this again." }
      }
      if ($PlanOnly) { Write-Host "  would install into $dest"; continue }
      New-Item -ItemType Directory -Force $dir | Out-Null
      $stage = "$dest.new"
      if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
      Copy-Item -Recurse $src $stage
      if (Test-Path $dest) { Remove-Item -Recurse -Force $dest }
      Rename-Item $stage 'website-studio'
      Write-Host "  installed: $dest"
      $installed += $dest
    }
    $plugins = Join-Path $HOME '.claude\plugins\installed_plugins.json'
    if ((Test-Path $plugins) -and (Select-String -Path $plugins -Pattern '"website-studio@' -Quiet)) {
      Write-Warning 'The website-studio plugin is also installed in Claude Code. Keep one: claude plugin uninstall website-studio@website-studio'
    }

    # 3. What it needs (only what is missing).
    if ($SkillOnly) {
      Write-Host '> Tools: skipped (-SkillOnly). The skill says what is missing the first time you use it.'
    } else {
      $skill = if ($installed) { $installed[0] } else { $src }
      $boot = Join-Path $skill 'scripts\bootstrap.ps1'
      $exe = if ($PSVersionTable.PSEdition -eq 'Core') { Join-Path $PSHOME 'pwsh.exe' } else { Join-Path $PSHOME 'powershell.exe' }
      $bootArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $boot)
      if ($PlanOnly) { $bootArgs += '-PlanOnly' }
      Write-Host '> Tools'
      & $exe @bootArgs
      if ($LASTEXITCODE -ne 0) {
        throw "Tool setup stopped (exit $LASTEXITCODE). Fix the message above, then run: powershell -ExecutionPolicy Bypass -File `"$boot`""
      }
    }

    Write-Host ''
    if ($PlanOnly) {
      Write-Host 'Nothing was changed. Run again without -PlanOnly to install.'
    } else {
      Write-Host 'Done. In Claude Code, type /website-studio, or just say what you need, for example:'
      Write-Host '  "Make a website for my bakery"   or   "Check www.example.com on phones"'
      Write-Host 'Not listed yet? Type /reload-skills, or start a new session.'
    }
  } finally {
    if ($tmp -and (Test-Path $tmp)) { Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue }
  }
}

try { Install-WebsiteStudio }
catch {
  Write-Host ''
  Write-Host "Stopped: $($_.Exception.Message)" -ForegroundColor Red
  # Typed into a window: the window stays open. Started by a file, a script or an agent: the caller learns that it failed.
  $line = [Environment]::GetCommandLineArgs()
  $called = $PSCommandPath -or ($line -match '^-(c|command|f|file|e|ec|enc|encodedcommand|noni|noninteractive)$')
  if ($called -and -not ($line -match '^-noe(xit)?$')) { exit 1 }
}
