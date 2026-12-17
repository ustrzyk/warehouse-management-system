<#
.SYNOPSIS
Starts Metro (Expo dev server) for the development build on port 8081
and makes sure adb reverse forwards 8081 and 7163 to the emulator.
#>
[CmdletBinding()]
param([string]$LogFile, [switch]$Clear)

$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'QaCommon.psm1') -Force

$paths = Get-QaPaths
Assert-QaPortFree -Port 8081 -Service 'Metro'

foreach ($port in 8081, 7163) {
    Invoke-QaAdb -Arguments @('reverse', "tcp:$port", "tcp:$port") -TimeoutSeconds 15 | Out-Null
}

if (-not $LogFile) { $LogFile = Join-Path $paths.Logs 'metro.log' }
New-Item -ItemType Directory -Force -Path (Split-Path $LogFile) | Out-Null

Set-Location (Join-Path $paths.RepoRoot 'mobile')
$clearFlag = if ($Clear) { ' --clear' } else { '' }
Write-Host "Metro -> http://localhost:8081, log: $LogFile"
& cmd.exe /c "npx expo start --port 8081$clearFlag > `"$LogFile`" 2>&1"
