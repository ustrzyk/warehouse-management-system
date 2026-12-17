<#
.SYNOPSIS
Verifies stored QA credentials by logging in to the QA backend.
Prints only status, roles and token metadata - never the password or the token.
Each login writes a LoginSucceeded/LoginFailed audit event to the QA database only.
#>
[CmdletBinding()]
param([ValidateSet('admin', 'manager', 'worker')][string[]]$Role = @('admin', 'manager', 'worker'))

$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'QaCommon.psm1') -Force
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$backend = Assert-QaBackendIsolated
Write-Host "Backend PID $($backend.Pid) -> $((@($backend.Databases) + '(no open session yet)')[0])"

$results = foreach ($r in $Role) {
    $status = (Get-QaCredentialStatus | Where-Object Role -eq $r)
    if (-not $status.Stored) {
        [pscustomobject]@{ Role = $r; Email = $null; Result = 'NOT RUN'; Detail = 'No stored credential' }
        continue
    }

    try {
        $login = Invoke-QaLogin -Role $r
        [pscustomobject]@{
            Role               = $r
            Email              = $status.Email
            Result             = 'PASS'
            Detail             = "200 OK; roles=$($login.roles -join ','); mustChangePassword=$($login.mustChangePassword); tokenType=$($login.tokenType); tokenLength=$($login.accessToken.Length); expiresAtUtc=$($login.expiresAtUtc)"
        }
        $login = $null
    }
    catch {
        $code = $null
        if ($_.Exception.Response) { $code = [int]$_.Exception.Response.StatusCode }
        [pscustomobject]@{ Role = $r; Email = $status.Email; Result = 'FAIL'; Detail = "HTTP $code $(Protect-QaText $_.Exception.Message)" }
    }
}

$paths = Get-QaPaths
$dir = Join-Path $paths.Artifacts 'api'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$file = Join-Path $dir ("credential-check-{0}.json" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
[ordered]@{
    ExecutedAtLocal = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss zzz')
    BackendPid      = $backend.Pid
    Results         = @($results)
} | ConvertTo-Json -Depth 4 | Set-Content -Path $file -Encoding UTF8

$results | Format-Table -AutoSize -Wrap
Write-Host "Evidence: $file"
