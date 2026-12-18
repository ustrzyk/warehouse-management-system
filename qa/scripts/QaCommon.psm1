Set-StrictMode -Version 2.0
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$script:QaRoot = Split-Path -Parent $PSScriptRoot
$script:RepoRoot = Split-Path -Parent $script:QaRoot
$script:CredentialDir = Join-Path $env:LOCALAPPDATA 'WarehouseQa\credentials'
$script:Roles = @('admin', 'manager', 'worker')

# Pobieram dane potrzebne do testów QA.
function Get-QaPaths {
    [pscustomobject]@{
        QaRoot        = $script:QaRoot
        RepoRoot      = $script:RepoRoot
        Reports       = Join-Path $script:QaRoot 'reports'
        Artifacts     = Join-Path $script:QaRoot 'artifacts'
        Logs          = Join-Path $script:QaRoot 'artifacts\logs'
        CredentialDir = $script:CredentialDir
        Adb           = Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'
    }
}

# Pobieram dane potrzebne do testów QA.
function Get-QaConfig {
    $config = [ordered]@{
        WMS_QA_API_BASE_URL  = 'https://localhost:7163'
        WMS_QA_WEB_URL       = 'http://localhost:5173'
        WMS_QA_SQL_SERVER    = 'localhost'
        WMS_QA_SOURCE_DB     = 'WarehouseDb'
        WMS_QA_DB            = 'WarehouseDb_QA'
        WMS_QA_DEVICE        = 'emulator-5554'
        WMS_QA_ADMIN_EMAIL   = 'admin@warehouse.test'
        WMS_QA_MANAGER_EMAIL = 'manager@warehouse.test'
        WMS_QA_WORKER_EMAIL  = 'worker@warehouse.test'
    }

    $envFile = Join-Path $script:QaRoot '.env.local'
    if (Test-Path $envFile) {
        foreach ($line in Get-Content $envFile) {
            if ($line -match '^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$') {
                $name = $Matches[1]
                $value = $Matches[2]
                if ($name -match 'PASSWORD|TOKEN|SECRET|KEY') {
                    throw "Secrets are not allowed in qa/.env.local ($name). Use Set-QaCredential.ps1."
                }
                $config[$name] = $value
            }
        }
    }

    [pscustomobject]$config
}

# Obsługuję ten etap procesu QA.
function Assert-QaDatabaseName([string]$Name) {
    $cfg = Get-QaConfig
    if ($Name -notmatch '^[A-Za-z0-9_]+_QA$' -or $Name -eq $cfg.WMS_QA_SOURCE_DB) {
        throw "Refusing to use '$Name' as QA database. The name must end with _QA and differ from the source database."
    }
}

# Pobieram dane potrzebne do testów QA.
function Get-QaConnectionString([string]$Database) {
    $cfg = Get-QaConfig
    if (-not $Database) { $Database = $cfg.WMS_QA_DB }
    Assert-QaDatabaseName $Database
    "Server=$($cfg.WMS_QA_SQL_SERVER);Database=$Database;Trusted_Connection=True;TrustServerCertificate=True"
}

# Uruchamiam krok przygotowania środowiska QA.
function Invoke-QaSql {
    param(
        [string]$Database = 'master',
        [Parameter(Mandatory = $true)][string]$Query,
        [hashtable]$Parameters = @{},
        [int]$Timeout = 600
    )

    $cfg = Get-QaConfig
    $cs = "Server=$($cfg.WMS_QA_SQL_SERVER);Database=$Database;Integrated Security=True;TrustServerCertificate=True"
    $connection = New-Object System.Data.SqlClient.SqlConnection $cs
    try {
        $connection.Open()
        $command = $connection.CreateCommand()
        $command.CommandText = $Query
        $command.CommandTimeout = $Timeout
        foreach ($key in $Parameters.Keys) {
            $value = $Parameters[$key]
            if ($null -eq $value) { $value = [DBNull]::Value }
            [void]$command.Parameters.AddWithValue("@$key", $value)
        }

        $adapter = New-Object System.Data.SqlClient.SqlDataAdapter $command
        $dataSet = New-Object System.Data.DataSet
        [void]$adapter.Fill($dataSet)

        if ($dataSet.Tables.Count -gt 0) {
            $table = $dataSet.Tables[0]
            foreach ($row in $table.Rows) {
                $item = [ordered]@{}
                foreach ($column in $table.Columns) {
                    $v = $row[$column.ColumnName]
                    if ($v -is [DBNull]) { $v = $null }
                    $item[$column.ColumnName] = $v
                }
                [pscustomobject]$item
            }
        }
    }
    finally {
        $connection.Dispose()
    }
}

# Pobieram dane potrzebne do testów QA.
function Get-QaListener([int]$Port) {
    Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue |
        Select-Object -First 1 |
        ForEach-Object {
            $process = Get-CimInstance Win32_Process -Filter "ProcessId=$($_.OwningProcess)"
            [pscustomobject]@{
                Port        = $Port
                Pid         = $_.OwningProcess
                Name        = $process.Name
                CommandLine = $process.CommandLine
            }
        }
}

# Obsługuję ten etap procesu QA.
function Assert-QaPortFree([int[]]$Port, [string]$Service) {
    foreach ($p in $Port) {
        $listener = Get-QaListener $p
        if ($listener) {
            throw "Port $p is already used by PID $($listener.Pid) ($($listener.Name)). Not starting a duplicate $Service."
        }
    }
}

# Obsługuję ten etap procesu QA.
function Protect-QaText([string]$Text) {
    if (-not $Text) { return $Text }
    $t = $Text -replace 'eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+', '[REDACTED_JWT]'
    $t = $t -replace '("?(accessToken|access_token|refreshToken|password|newPassword|currentPassword|pwd)"?\s*[:=]\s*"?)[^",;\s}]+', '$1[REDACTED]'
    $t -replace '(Bearer\s+)[A-Za-z0-9._-]+', '$1[REDACTED]'
}

# Pobieram dane potrzebne do testów QA.
function Get-QaBackendDatabase {
    $cfg = Get-QaConfig
    $listener = Get-QaListener 7163
    if (-not $listener) { return $null }
    $databases = @(Invoke-QaSql -Query 'SELECT DISTINCT DB_NAME(database_id) AS db FROM sys.dm_exec_sessions WHERE host_process_id = @p' `
            -Parameters @{ p = [int]$listener.Pid } | ForEach-Object { $_.db })
    [pscustomobject]@{
        Pid                    = $listener.Pid
        Process                = $listener.Name
        Databases              = $databases
        CommandLineUsesQaDb    = [bool]($listener.CommandLine -and
            $listener.CommandLine -match [regex]::Escape("Database=$($cfg.WMS_QA_DB);"))
    }
}

# Obsługuję ten etap procesu QA.
function Assert-QaBackendIsolated {
    $cfg = Get-QaConfig
    $info = Get-QaBackendDatabase
    if (-not $info) { throw 'Backend is not running on port 7163. Start it with qa\scripts\Start-QaBackend.ps1.' }
    $foreign = @($info.Databases | Where-Object { $_ -ne $cfg.WMS_QA_DB })
    if ($foreign.Count -gt 0) {
        throw "Backend PID $($info.Pid) is connected to $($foreign -join ', '). Refusing to run QA operations outside $($cfg.WMS_QA_DB)."
    }
    if ($info.Databases.Count -eq 0 -and -not $info.CommandLineUsesQaDb) {
        throw "Cannot confirm that backend PID $($info.Pid) uses $($cfg.WMS_QA_DB). Start it with qa\scripts\Start-QaBackend.ps1."
    }
    $info
}

# Pobieram dane potrzebne do testów QA.
function Get-QaCredentialPath([string]$Role) {
    Join-Path $script:CredentialDir "$Role.clixml"
}

# Ustawiam parametry środowiska QA.
function Set-QaCredential {
    param(
        [Parameter(Mandatory = $true)][ValidateSet('admin', 'manager', 'worker')][string]$Role,
        [string]$Email
    )

    $cfg = Get-QaConfig
    if (-not $Email) { $Email = $cfg."WMS_QA_$($Role.ToUpperInvariant())_EMAIL" }

    $secure = Read-Host -AsSecureString "Password for $Email ($Role)"
    if ($secure.Length -eq 0) { throw 'Empty password - nothing saved.' }

    New-Item -ItemType Directory -Force -Path $script:CredentialDir | Out-Null
    New-Object System.Management.Automation.PSCredential($Email, $secure) |
        Export-Clixml -Path (Get-QaCredentialPath $Role)

    "Saved DPAPI-protected credential for role '$Role' ($Email)."
}

# Pobieram dane potrzebne do testów QA.
function Get-QaCredential {
    param([Parameter(Mandatory = $true)][ValidateSet('admin', 'manager', 'worker')][string]$Role)

    $path = Get-QaCredentialPath $Role
    if (-not (Test-Path $path)) {
        throw "No stored credential for role '$Role'. Run qa\scripts\Set-QaCredential.ps1 -Role $Role."
    }
    Import-Clixml -Path $path
}

# Pobieram dane potrzebne do testów QA.
function Get-QaCredentialStatus {
    foreach ($role in $script:Roles) {
        $path = Get-QaCredentialPath $role
        $stored = Test-Path $path
        $email = $null
        if ($stored) { $email = (Import-Clixml -Path $path).UserName }
        [pscustomobject]@{ Role = $role; Stored = $stored; Email = $email }
    }
}

# Uruchamiam krok przygotowania środowiska QA.
function Invoke-QaLogin {
    param([Parameter(Mandatory = $true)][ValidateSet('admin', 'manager', 'worker')][string]$Role)

    $cfg = Get-QaConfig
    Assert-QaBackendIsolated | Out-Null
    $credential = Get-QaCredential $Role
    $body = @{
        email    = $credential.UserName
        password = $credential.GetNetworkCredential().Password
    } | ConvertTo-Json -Compress

    try {
        Invoke-RestMethod -Method Post -Uri "$($cfg.WMS_QA_API_BASE_URL)/api/auth/login" `
            -ContentType 'application/json' -Body $body
    }
    finally {
        $body = $null
    }
}

# Pobieram dane potrzebne do testów QA.
function Get-QaAuthHeader {
    param([Parameter(Mandatory = $true)][ValidateSet('admin', 'manager', 'worker')][string]$Role)
    $login = Invoke-QaLogin -Role $Role
    @{ Authorization = "Bearer $($login.accessToken)" }
}

# Obsługuję ten etap procesu QA.
function Invoke-WithQaCredentials {
    param(
        [string[]]$Role = $script:Roles,
        [Parameter(Mandatory = $true)][scriptblock]$ScriptBlock
    )

    $names = @()
    try {
        foreach ($r in $Role) {
            $credential = Get-QaCredential $r
            $prefix = "WMS_QA_$($r.ToUpperInvariant())"
            [Environment]::SetEnvironmentVariable("${prefix}_EMAIL", $credential.UserName, 'Process')
            [Environment]::SetEnvironmentVariable("${prefix}_PASSWORD", $credential.GetNetworkCredential().Password, 'Process')
            $names += "${prefix}_EMAIL", "${prefix}_PASSWORD"
        }
        & $ScriptBlock
    }
    finally {
        foreach ($n in $names) { [Environment]::SetEnvironmentVariable($n, $null, 'Process') }
    }
}

# Uruchamiam krok przygotowania środowiska QA.
function Invoke-QaAdb {
    param([Parameter(Mandatory = $true)][string[]]$Arguments, [int]$TimeoutSeconds = 30)

    $paths = Get-QaPaths
    $cfg = Get-QaConfig
    $job = Start-Job -ScriptBlock {
        param($adb, $device, $arguments)
        (& $adb -s $device @arguments 2>&1) | ForEach-Object { "$_" }
    } -ArgumentList $paths.Adb, $cfg.WMS_QA_DEVICE, $Arguments

    try {
        if (Wait-Job $job -Timeout $TimeoutSeconds) { Receive-Job $job }
        else { Stop-Job $job; "TIMEOUT after ${TimeoutSeconds}s: adb $($Arguments -join ' ')" }
    }
    finally {
        Remove-Job $job -Force
    }
}

Export-ModuleMember -Function *
