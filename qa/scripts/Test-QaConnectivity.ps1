[CmdletBinding()]
param(
    [ValidateSet('admin', 'manager', 'worker')][string]$Role = 'worker'
)

$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'QaCommon.psm1') -Force

$paths = Get-QaPaths
$outDir = Join-Path $paths.Artifacts 'connectivity'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$checks = New-Object System.Collections.ArrayList

# Obsługuję ten etap procesu QA.
function Add-Check([string]$Id, [string]$Name, [string]$Expected, [string]$Actual, [bool]$Pass, $Details = $null, [string]$Status) {
    if (-not $Status) { $Status = if ($Pass) { 'PASS' } else { 'FAIL' } }
    [void]$checks.Add([pscustomobject]@{
            Id = $Id; Name = $Name; Expected = $Expected; Actual = $Actual; Status = $Status; Details = $Details
        })
    '{0,-8} {1,-5} {2} -> {3}' -f $Id, $Status, $Name, $Actual
}

# Obsługuję ten etap procesu QA.
function Get-TlsInfo([string]$HostName, [int]$Port, [System.Security.Authentication.SslProtocols]$Protocol) {
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $client.Connect($HostName, $Port)
        $script:remoteCert = $null
        $callback = [System.Net.Security.RemoteCertificateValidationCallback] {
            param($s, $cert, $chain, $errors)
            $script:remoteCert = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($cert)
            $script:remoteErrors = $errors
            $true
        }
        $ssl = New-Object System.Net.Security.SslStream($client.GetStream(), $false, $callback)
        try {
            $ssl.AuthenticateAsClient($HostName, $null, $Protocol, $false)
            [pscustomobject]@{
                Ok          = $true
                Protocol    = "$($ssl.SslProtocol)"
                Cipher      = "$($ssl.CipherAlgorithm) $($ssl.CipherStrength)"
                Hash        = "$($ssl.HashAlgorithm)"
                KeyExchange = "$($ssl.KeyExchangeAlgorithm)"
                Certificate = $script:remoteCert
                PolicyErrors = "$script:remoteErrors"
                Error       = $null
            }
        }
        finally { $ssl.Dispose() }
    }
    catch {
        $inner = $_.Exception
        while ($inner.InnerException) { $inner = $inner.InnerException }
        [pscustomobject]@{ Ok = $false; Protocol = "$Protocol"; Error = $inner.Message }
    }
    finally { $client.Close() }
}

# Obsługuję ten etap procesu QA.
function Invoke-Curl([string[]]$CurlArgs) {
    $ErrorActionPreference = 'Continue'
    $raw = (& curl.exe @CurlArgs 2>&1 | ForEach-Object { "$_" }) -join "`n"
    [pscustomobject]@{ ExitCode = $LASTEXITCODE; Output = $raw.Trim() }
}

"== Connectivity check $stamp"

# --- TLS on 7163 -----------------------------------------------------------
$default = Get-TlsInfo 'localhost' 7163 ([System.Security.Authentication.SslProtocols]::None)
$cert = $default.Certificate
$san = ($cert.Extensions | Where-Object { $_.Oid.Value -eq '2.5.29.17' } | ForEach-Object { $_.Format($false) }) -join '; '
$eku = ($cert.Extensions | Where-Object { $_.Oid.Value -eq '2.5.29.37' } | ForEach-Object { $_.Format($false) }) -join '; '
$daysLeft = [int]($cert.NotAfter - (Get-Date)).TotalDays
Add-Check 'NET-01' 'TLS handshake https://localhost:7163 (OS default protocol)' 'handshake OK, no policy errors' `
    "$($default.Protocol), $($default.Cipher), policy errors: $($default.PolicyErrors)" `
    ($default.Ok -and $default.PolicyErrors -eq 'None') | Out-Host

$chain = New-Object System.Security.Cryptography.X509Certificates.X509Chain
$chain.ChainPolicy.RevocationMode = 'NoCheck'
$chainOk = $chain.Build($cert)
$chainNames = ($chain.ChainElements | ForEach-Object { $_.Certificate.Subject }) -join ' <- '
$chainOnline = New-Object System.Security.Cryptography.X509Certificates.X509Chain
$chainOnline.ChainPolicy.RevocationMode = 'Online'
[void]$chainOnline.Build($cert)
$revStatus = (($chainOnline.ChainStatus | ForEach-Object { "$($_.Status)" }) | Select-Object -Unique) -join ', '
if (-not $revStatus) { $revStatus = 'NoError' }

$certDetails = [ordered]@{
    Subject      = $cert.Subject
    Issuer       = $cert.Issuer
    SAN          = $san
    EKU          = $eku
    NotBefore    = $cert.NotBefore.ToString('yyyy-MM-dd HH:mm:ss')
    NotAfter     = $cert.NotAfter.ToString('yyyy-MM-dd HH:mm:ss')
    DaysLeft     = $daysLeft
    KeyAlgorithm = $cert.PublicKey.Oid.FriendlyName
    KeySize      = $cert.PublicKey.Key.KeySize
    Signature    = $cert.SignatureAlgorithm.FriendlyName
    Thumbprint   = $cert.Thumbprint
    Chain        = $chainNames
    ChainValidNoRevocation = $chainOk
    RevocationStatusOnline = $revStatus
}
Add-Check 'NET-02' 'Server certificate: SAN, validity, chain' 'SAN contains localhost, valid > 30 days, chain trusted' `
    "SAN=$san; expires $($certDetails.NotAfter) ($daysLeft d); chain=$chainOk; revocation(online)=$revStatus" `
    ($san -match 'localhost' -and $daysLeft -gt 30 -and $chainOk) $certDetails | Out-Host

$protocolResults = [ordered]@{}
$protocolSummary = @()
foreach ($p in 'Tls', 'Tls11', 'Tls12', 'Tls13') {
    $r = Get-TlsInfo 'localhost' 7163 ([System.Security.Authentication.SslProtocols]::$p)
    $protocolResults[$p] = $(if ($r.Ok) { "accepted ($($r.Protocol), $($r.Cipher), $($r.KeyExchange))" } else { "rejected: $($r.Error)" })
    $protocolSummary += "$p=" + $(if ($r.Ok) { "accepted[$($r.Protocol)]" } else { 'rejected' })
}
$legacyRejected = ($protocolResults['Tls'] -like 'rejected*') -and ($protocolResults['Tls11'] -like 'rejected*')
$modernOk = ($protocolResults['Tls12'] -like 'accepted*') -and ($protocolResults['Tls13'] -like 'accepted*')
Add-Check 'NET-03' 'TLS protocol matrix on 7163' 'TLS 1.0/1.1 rejected, TLS 1.2/1.3 accepted' `
    ($protocolSummary -join ', ') `
    ($legacyRejected -and $modernOk) $protocolResults | Out-Host

# --- HTTP endpoints ---------------------------------------------------------
$fmt = '%{http_code}|%{redirect_url}|%{ssl_verify_result}'
$r = Invoke-Curl @('-sS', '-o', 'NUL', '-w', $fmt, 'http://localhost:5065/api/auth/me')
$parts = $r.Output -split '\|'; $code = $parts[0]; $location = $parts[1]
Add-Check 'NET-04' 'HTTP 5065 redirects to HTTPS 7163' '307 -> https://localhost:7163/api/auth/me' "$code -> $location" `
    ($code -eq '307' -and $location -eq 'https://localhost:7163/api/auth/me') | Out-Host

$r = Invoke-Curl @('-sS', '-o', 'NUL', '-w', $fmt, 'https://localhost:7163/api/auth/me')
Add-Check 'NET-05' 'curl (Schannel) without --ssl-no-revoke' 'informational: revocation check result' `
    "exit $($r.ExitCode): $((($r.Output -split "`n") | Select-Object -First 1))" ($r.ExitCode -eq 0) `
    -Status $(if ($r.ExitCode -eq 0) { 'PASS' } else { 'INFO' }) | Out-Host

$r = Invoke-Curl @('-sS', '--ssl-no-revoke', '-o', 'NUL', '-w', '%{http_code}|%{content_type}', 'https://localhost:7163/openapi/v1.json')
$parts = $r.Output -split '\|'; $code = $parts[0]; $ctype = $parts[1]
Add-Check 'NET-06' 'GET https://localhost:7163/openapi/v1.json' '200 application/json' "$code $ctype" `
    ($code -eq '200' -and $ctype -match 'json') | Out-Host

$headersFile = Join-Path $outDir "headers-7163-$stamp.txt"
$r = Invoke-Curl @('-sS', '--ssl-no-revoke', '-D', $headersFile, '-o', 'NUL', '-w', '%{http_code}', 'https://localhost:7163/api/auth/me')
$hdr = Get-Content $headersFile
$wwwAuth = ($hdr | Where-Object { $_ -match '^WWW-Authenticate:' }) -join ' '
$hsts = ($hdr | Where-Object { $_ -match '^Strict-Transport-Security:' }) -join ' '
Add-Check 'NET-07' 'GET https://localhost:7163/api/auth/me without token' '401 + WWW-Authenticate: Bearer' "$($r.Output) $wwwAuth" `
    ($r.Output -eq '401' -and $wwwAuth -match 'Bearer') @{ HSTS = $(if ($hsts) { $hsts } else { 'absent' }); Server = (($hdr | Where-Object { $_ -match '^Server:' }) -join ' ') } | Out-Host

# --- Web (Vite proxy) ---------------------------------------------------------
$r = Invoke-Curl @('-sS', '-o', 'NUL', '-w', '%{http_code}|%{content_type}', 'http://localhost:5173/')
$parts = $r.Output -split '\|'; $code = $parts[0]; $ctype = $parts[1]
Add-Check 'NET-08' 'GET http://localhost:5173/ (Vite)' '200 text/html' "$code $ctype" ($code -eq '200' -and $ctype -match 'html') | Out-Host

$r = Invoke-Curl @('-sS', '-o', 'NUL', '-w', '%{http_code}', 'http://localhost:5173/api/auth/me')
Add-Check 'NET-09' 'GET http://localhost:5173/api/auth/me via proxy, no token' '401 (proxied to backend)' $r.Output ($r.Output -eq '401') | Out-Host

$backend = Assert-QaBackendIsolated
$credential = Get-QaCredential $Role
$cfg = Get-QaConfig
try {
    $body = @{ email = $credential.UserName; password = $credential.GetNetworkCredential().Password } | ConvertTo-Json -Compress
    $login = Invoke-WebRequest -UseBasicParsing -Method Post -Uri 'http://localhost:5173/api/auth/login' -ContentType 'application/json' -Body $body
    $loginJson = $login.Content | ConvertFrom-Json
    $token = $loginJson.accessToken
    $me = Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:5173/api/auth/me' -Headers @{ Authorization = "Bearer $token" }
    $meJson = $me.Content | ConvertFrom-Json
    Add-Check 'NET-10' "Login + /api/auth/me via Vite proxy ($Role)" '200 / 200, role returned' `
        "login $($login.StatusCode), me $($me.StatusCode), email $($meJson.email), role(s) $((@($meJson.roles) + @($meJson.role) | Where-Object { $_ }) -join ',')" `
        ($login.StatusCode -eq 200 -and $me.StatusCode -eq 200 -and $token) | Out-Host
}
catch {
    Add-Check 'NET-10' "Login + /api/auth/me via Vite proxy ($Role)" '200 / 200' (Protect-QaText $_.Exception.Message) $false | Out-Host
}
finally {
    $body = $null; $token = $null; $credential = $null
}

# --- Backend -> SQL Server (after the login above, so the pool holds a session) ---
$backendDb = Get-QaBackendDatabase
Add-Check 'NET-11' 'Backend 7163 -> SQL Server database' "only $($cfg.WMS_QA_DB)" `
    "PID $($backendDb.Pid): $($backendDb.Databases -join ', ')" `
    (@($backendDb.Databases | Where-Object { $_ -ne $cfg.WMS_QA_DB }).Count -eq 0 -and @($backendDb.Databases).Count -gt 0) | Out-Host

# --- Metro and Android --------------------------------------------------------
$r = Invoke-Curl @('-sS', 'http://localhost:8081/status')
Add-Check 'NET-12' 'Metro http://localhost:8081/status (host)' 'packager-status:running' $r.Output ($r.Output -eq 'packager-status:running') | Out-Host

$devices = (Invoke-QaAdb -Arguments @('devices')) -join "`n"
$reverse = (Invoke-QaAdb -Arguments @('reverse', '--list')) -join "`n"
Add-Check 'NET-13' 'adb reverse 7163 and 8081' 'tcp:7163 tcp:7163 and tcp:8081 tcp:8081' ($reverse -replace '\s+', ' ').Trim() `
    ($reverse -match 'tcp:7163 tcp:7163' -and $reverse -match 'tcp:8081 tcp:8081') @{ Devices = $devices } | Out-Host

$deviceMetro = (Invoke-QaAdb -Arguments @('shell', "(printf 'GET /status HTTP/1.0\r\nHost: localhost\r\n\r\n'; sleep 2) | nc localhost 8081")) -join "`n"
Add-Check 'NET-14' 'Metro /status from emulator (localhost:8081 via reverse)' 'packager-status:running' `
    $(if ($deviceMetro -match 'packager-status:running') { 'packager-status:running' } else { ($deviceMetro -split "`n" | Select-Object -First 1) }) `
    ($deviceMetro -match 'packager-status:running') | Out-Host

$deviceTls = (Invoke-QaAdb -Arguments @('shell', "(printf '\x16\x03\x01\x00\x05\x01\x00\x00\x01\x00'; sleep 1) | nc -w 3 localhost 7163 | head -c 5 | od -An -tx1")) -join ' '
Add-Check 'NET-15' 'TCP to 7163 from emulator (via reverse) reaches TLS listener' 'TLS alert/handshake record (0x15 or 0x16)' `
    ($deviceTls -replace '\s+', ' ').Trim() ($deviceTls -match '\b1[56]\b') | Out-Host

$result = [pscustomobject]@{
    CapturedAt = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss zzz')
    Role       = $Role
    Checks     = @($checks)
}
$jsonPath = Join-Path $outDir "connectivity-$stamp.json"
Protect-QaText ($result | ConvertTo-Json -Depth 5) | Set-Content -Path $jsonPath -Encoding UTF8
"Saved: $($jsonPath.Replace($paths.RepoRoot, '.'))"

