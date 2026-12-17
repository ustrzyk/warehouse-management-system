<#
.SYNOPSIS
Starts the Vite dev server for the web app (port 5173, proxy /api -> 7163).
#>
[CmdletBinding()]
param([string]$LogFile)

$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'QaCommon.psm1') -Force

$paths = Get-QaPaths
Assert-QaPortFree -Port 5173 -Service 'web dev server'
if (-not $LogFile) { $LogFile = Join-Path $paths.Logs 'web.log' }
New-Item -ItemType Directory -Force -Path (Split-Path $LogFile) | Out-Null

Set-Location (Join-Path $paths.RepoRoot 'web')
Write-Host "Web -> http://localhost:5173, log: $LogFile"
& cmd.exe /c "npm run dev > `"$LogFile`" 2>&1"
