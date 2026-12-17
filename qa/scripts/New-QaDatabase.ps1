<#
.SYNOPSIS
Creates the isolated QA database as a copy of the development database.

.DESCRIPTION
Takes a COPY_ONLY backup of the source database (does not affect its backup chain
and does not modify its data), then restores it under the QA name with new files.
Only a database whose name ends with _QA can be created or replaced.
Use -SeedBackup to reset the QA database from an earlier seed without a new backup.
#>
[CmdletBinding()]
param(
    [switch]$Force,
    [string]$SeedBackup
)

$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'QaCommon.psm1') -Force

$cfg = Get-QaConfig
$source = $cfg.WMS_QA_SOURCE_DB
$target = $cfg.WMS_QA_DB
Assert-QaDatabaseName $target
if ($source -notmatch '^[A-Za-z0-9_]+$') { throw "Invalid source database name '$source'." }

$exists = @(Invoke-QaSql -Query 'SELECT name FROM sys.databases WHERE name = @n' -Parameters @{ n = $target })
if ($exists.Count -gt 0 -and -not $Force) {
    throw "Database $target already exists. Use -Force to replace it (only the QA database is replaced)."
}

$paths = Invoke-QaSql -Query @"
SELECT CAST(SERVERPROPERTY('InstanceDefaultBackupPath') AS nvarchar(400)) AS BackupPath,
       CAST(SERVERPROPERTY('InstanceDefaultDataPath') AS nvarchar(400)) AS DataPath,
       CAST(SERVERPROPERTY('InstanceDefaultLogPath') AS nvarchar(400)) AS LogPath
"@

if ($SeedBackup) {
    $backupFile = $SeedBackup
}
else {
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $backupFile = Join-Path $paths.BackupPath "${target}_seed_$stamp.bak"
    Write-Host "COPY_ONLY backup of [$source] -> $backupFile"
    Invoke-QaSql -Query "BACKUP DATABASE [$source] TO DISK = @file WITH COPY_ONLY, INIT, CHECKSUM, NAME = N'QA seed copy'" `
        -Parameters @{ file = $backupFile } | Out-Null
}

$files = @(Invoke-QaSql -Query 'RESTORE FILELISTONLY FROM DISK = @file' -Parameters @{ file = $backupFile })
if ($files.Count -eq 0) { throw "No files found in backup $backupFile." }

$moves = @()
$parameters = @{ file = $backupFile }
$dataIndex = 0
$logIndex = 0
for ($i = 0; $i -lt $files.Count; $i++) {
    $f = $files[$i]
    if ($f.Type -eq 'L') {
        $suffix = if ($logIndex -eq 0) { '' } else { "_$logIndex" }
        $physical = Join-Path $paths.LogPath "${target}_log$suffix.ldf"
        $logIndex++
    }
    else {
        $extension = if ($dataIndex -eq 0) { 'mdf' } else { 'ndf' }
        $suffix = if ($dataIndex -eq 0) { '' } else { "_$dataIndex" }
        $physical = Join-Path $paths.DataPath "$target$suffix.$extension"
        $dataIndex++
    }
    $parameters["l$i"] = $f.LogicalName
    $parameters["p$i"] = $physical
    $moves += "MOVE @l$i TO @p$i"
}

if ($exists.Count -gt 0) {
    Write-Host "Replacing existing QA database [$target]"
    Invoke-QaSql -Query "ALTER DATABASE [$target] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [$target];" | Out-Null
}

Write-Host "Restoring [$target] from $backupFile"
Invoke-QaSql -Query "RESTORE DATABASE [$target] FROM DISK = @file WITH $($moves -join ', '), RECOVERY, CHECKSUM" `
    -Parameters $parameters | Out-Null
Invoke-QaSql -Query "ALTER DATABASE [$target] SET RECOVERY SIMPLE" | Out-Null

$countQuery = @"
SELECT t.name AS TableName, SUM(p.rows) AS [Rows]
FROM sys.tables t
JOIN sys.partitions p ON p.object_id = t.object_id AND p.index_id IN (0, 1)
GROUP BY t.name
"@
$sourceCounts = @{}
Invoke-QaSql -Database $source -Query $countQuery | ForEach-Object { $sourceCounts[$_.TableName] = [long]$_.Rows }

$comparison = Invoke-QaSql -Database $target -Query $countQuery | Sort-Object TableName | ForEach-Object {
    [pscustomobject]@{
        Table    = $_.TableName
        Source   = $sourceCounts[$_.TableName]
        QaCopy   = [long]$_.Rows
        Identical = ($sourceCounts[$_.TableName] -eq [long]$_.Rows)
    }
}

$result = [pscustomobject]@{
    SourceDatabase = $source
    QaDatabase     = $target
    SeedBackup     = $backupFile
    CreatedAt      = (Get-Date).ToString('o')
    Tables         = @($comparison).Count
    AllIdentical   = -not (@($comparison) | Where-Object { -not $_.Identical })
    Comparison     = $comparison
}

$out = Join-Path (Get-QaPaths).Artifacts 'sql'
New-Item -ItemType Directory -Force -Path $out | Out-Null
$result | ConvertTo-Json -Depth 4 | Set-Content -Encoding UTF8 -Path (Join-Path $out 'qa-database-created.json')
$result
