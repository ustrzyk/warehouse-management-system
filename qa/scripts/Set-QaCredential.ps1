<#
.SYNOPSIS
Stores QA account passwords for the current Windows user (DPAPI, outside the repository).

.EXAMPLE
.\qa\scripts\Set-QaCredential.ps1
.\qa\scripts\Set-QaCredential.ps1 -Role worker -Verify
#>
[CmdletBinding()]
param(
    [ValidateSet('admin', 'manager', 'worker')][string[]]$Role = @('admin', 'manager', 'worker'),
    [switch]$Verify
)

$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'QaCommon.psm1') -Force

foreach ($r in $Role) { Set-QaCredential -Role $r }
Get-QaCredentialStatus | Format-Table -AutoSize

if ($Verify) { & (Join-Path $PSScriptRoot 'Test-QaCredential.ps1') -Role $Role }
