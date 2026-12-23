<#
.SYNOPSIS
  Website Studio bootstrap for Windows. Makes sure Node.js 22+ is available, then runs `node site.mjs setup`,
  which gets a small browser for pictures and checks if the computer has none (most have Edge or Chrome).

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File bootstrap.ps1
  powershell -ExecutionPolicy Bypass -File bootstrap.ps1 -PlanOnly   # only show what would be installed
#>
[CmdletBinding()]
param([switch]$PlanOnly)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$site = Join-Path $here 'site.mjs'
$wsHome = if ($env:WEBSITE_STUDIO_HOME) { $env:WEBSITE_STUDIO_HOME } else { Join-Path $env:USERPROFILE '.website-studio' }

function Get-NodeMajor {
  $cmd = Get-Command node -ErrorAction SilentlyContinue
  if (-not $cmd) { return 0 }
  try { $v = & $cmd.Source --version } catch { return 0 }
  if ("$v" -match '^v(\d+)\.') { return [int]$Matches[1] }
  return 0
}

function Update-SessionPath {
  $machine = [Environment]::GetEnvironmentVariable('Path', 'Machine')
  $user = [Environment]::GetEnvironmentVariable('Path', 'User')
  $env:Path = (@($env:Path, $machine, $user) | Where-Object { $_ }) -join ';'
}

# Official Node 22 zip from nodejs.org, checked against SHASUMS256.txt, unpacked into ~/.website-studio/node.
# No admin rights needed.
function Install-NodePrivate {
  $arch = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { 'arm64' } else { 'x64' }
  $base = 'https://nodejs.org/dist/latest-v22.x'
  $sums = (Invoke-WebRequest -UseBasicParsing "$base/SHASUMS256.txt").Content
  $line = ($sums -split "`n") | Where-Object { $_ -match "node-v[\d.]+-win-$arch\.zip\s*$" } | Select-Object -First 1
  if (-not $line) { throw "No Node.js 22 build found for win-$arch." }
  $parts = $line.Trim() -split '\s+'
  $hash = $parts[0]; $file = $parts[1]
  $tmp = Join-Path $env:TEMP $file
  Write-Host "  downloading $file"
  Invoke-WebRequest -UseBasicParsing "$base/$file" -OutFile $tmp
  if ((Get-FileHash $tmp -Algorithm SHA256).Hash.ToLower() -ne $hash.ToLower()) {
    Remove-Item $tmp -Force
    throw 'The Node.js download did not match its checksum. Try again later.'
  }
  New-Item -ItemType Directory -Force $wsHome | Out-Null
  $dest = Join-Path $wsHome 'node'
  if (Test-Path $dest) { Remove-Item -Recurse -Force $dest }
  Expand-Archive $tmp -DestinationPath $wsHome -Force
  Rename-Item (Join-Path $wsHome ($file -replace '\.zip$', '')) 'node'
  Remove-Item $tmp -Force
  $userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
  if (-not (($userPath -split ';') -contains $dest)) {
    [Environment]::SetEnvironmentVariable('Path', (@($dest, $userPath) | Where-Object { $_ }) -join ';', 'User')
    Write-Host "  added $dest to your user PATH (new terminals will see it)"
  }
  $env:Path = "$dest;$env:Path"
}

Write-Host 'Website Studio bootstrap (Windows)'
if (-not (Test-Path $site)) { throw "site.mjs not found next to this script ($here)." }

$major = Get-NodeMajor
if ($major -lt 22) {
  $found = if ($major) { "v$major" } else { 'none' }
  if ($PlanOnly) {
    Write-Host "  Node.js 22+ is needed (found: $found, about 35 MB); it would be installed first."
    Write-Host '  Run again without -PlanOnly to install it.'
    exit 0
  }
  Write-Host "> Installing Node.js 22+ (found: $found)"
  $ok = $false
  if (Get-Command winget -ErrorAction SilentlyContinue) {
    & winget install --id OpenJS.NodeJS.LTS -e --silent --accept-source-agreements --accept-package-agreements | Out-Host
    Update-SessionPath
    $ok = (Get-NodeMajor) -ge 22
  }
  if (-not $ok) {
    Write-Host '  winget was not available or did not finish; installing a private copy instead'
    Install-NodePrivate
    $ok = (Get-NodeMajor) -ge 22
  }
  if (-not $ok) { throw 'Node.js 22+ could not be installed. Install it from https://nodejs.org, then run this again.' }
}
Write-Host ("  node " + (& node --version))

$setupArgs = @($site, 'setup')
if (-not $PlanOnly) { $setupArgs += '--yes' }
& node @setupArgs
exit $LASTEXITCODE
