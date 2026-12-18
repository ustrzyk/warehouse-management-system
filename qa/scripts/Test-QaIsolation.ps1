<#
.SYNOPSIS
Proves that the running backend writes only to the QA database.

.DESCRIPTION
Sends one login request for a non-existent account (random throw-away password),
which the API records as a LoginFailed audit event. Compares UserAuditEvents in
the source and QA databases before and after the request and checks which
database the backend process has SQL sessions with. Writes the evidence to
qa/artifacts/api/isolation-probe-<timestamp>.json. No real account is touched.
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'QaCommon.psm1') -Force

$cfg = Get-QaConfig
$paths = Get-QaPaths
Assert-QaBackendIsolated | Out-Null

# Obsługuję ten etap procesu QA.
function Get-AuditState([string]$Database) {
    Invoke-QaSql -Database $Database -Query 'SELECT COUNT(*) AS Count, MAX(Id) AS MaxId FROM UserAuditEvents'
}

$sourceBefore = Get-AuditState $cfg.WMS_QA_SOURCE_DB
$qaBefore = Get-AuditState $cfg.WMS_QA_DB

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$probeEmail = "qa-isolation-probe-$stamp@invalid.test"
$body = @{ email = $probeEmail; password = [guid]::NewGuid().ToString('N') } | ConvertTo-Json -Compress
$probeStartUtc = (Get-Date).ToUniversalTime().AddSeconds(-5)

$status = $null
try {
    $response = Invoke-WebRequest -Method Post -Uri "$($cfg.WMS_QA_API_BASE_URL)/api/auth/login" `
        -ContentType 'application/json' -Body $body -UseBasicParsing -TimeoutSec 60
    $status = [int]$response.StatusCode
}
catch {
    if ($_.Exception.Response) { $status = [int]$_.Exception.Response.StatusCode } else { throw }
}
finally {
    $body = $null
}

Start-Sleep -Seconds 1
$sourceAfter = Get-AuditState $cfg.WMS_QA_SOURCE_DB
$qaAfter = Get-AuditState $cfg.WMS_QA_DB
$after = Get-QaBackendDatabase
# The API deliberately does not store the e-mail of unknown accounts, so the probe
# event is identified as a new LoginFailed/"Unknown account." row inside the probe window.
$probeQuery = "SELECT Id, EventType, OccurredAtUtc, Note FROM UserAuditEvents WHERE Id > @maxId AND EventType = 'LoginFailed' AND Note = 'Unknown account.' AND OccurredAtUtc >= @since ORDER BY Id"
$probeEvents = @(Invoke-QaSql -Database $cfg.WMS_QA_DB -Query $probeQuery `
        -Parameters @{ maxId = [long]$qaBefore.MaxId; since = $probeStartUtc } |
        Select-Object Id, EventType, @{ n = 'OccurredAtUtc'; e = { $_.OccurredAtUtc.ToString('yyyy-MM-ddTHH:mm:ss.fffZ') } }, Note)
$sourceProbeEvents = @(Invoke-QaSql -Database $cfg.WMS_QA_SOURCE_DB -Query $probeQuery `
        -Parameters @{ maxId = [long]$sourceBefore.MaxId; since = $probeStartUtc }).Count

$checks = [ordered]@{
    LoginRejectedWith401       = ($status -eq 401)
    SourceAuditUnchanged       = ($sourceAfter.Count -eq $sourceBefore.Count -and $sourceProbeEvents -eq 0)
    QaAuditIncreasedByProbe    = ($qaAfter.Count -eq $qaBefore.Count + 1 -and $probeEvents.Count -eq 1)
    BackendSessionsOnlyOnQaDb  = (@($after.Databases).Count -gt 0 -and @($after.Databases | Where-Object { $_ -ne $cfg.WMS_QA_DB }).Count -eq 0)
    BackendCommandLineUsesQaDb = $after.CommandLineUsesQaDb
}
$result = if ($checks.Values -contains $false) { 'FAIL' } else { 'PASS' }

$evidence = [ordered]@{
    Result           = $result
    ExecutedAtLocal  = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss zzz')
    BackendPid       = $after.Pid
    BackendDatabases = @($after.Databases)
    ProbeEmail       = $probeEmail
    HttpStatus       = $status
    Source           = [ordered]@{ Database = $cfg.WMS_QA_SOURCE_DB; Before = $sourceBefore.Count; After = $sourceAfter.Count; ProbeEvents = $sourceProbeEvents }
    Qa               = [ordered]@{ Database = $cfg.WMS_QA_DB; Before = $qaBefore.Count; After = $qaAfter.Count; ProbeEvents = $probeEvents }
    Checks           = $checks
}

$dir = Join-Path $paths.Artifacts 'api'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$file = Join-Path $dir "isolation-probe-$stamp.json"
$evidence | ConvertTo-Json -Depth 5 | Set-Content -Path $file -Encoding UTF8

$checks.GetEnumerator() | ForEach-Object { [pscustomobject]@{ Check = $_.Key; Passed = $_.Value } } | Format-Table -AutoSize | Out-String | Write-Host
Write-Host "Isolation: $result (evidence: $file)"
if ($result -ne 'PASS') { exit 1 }
