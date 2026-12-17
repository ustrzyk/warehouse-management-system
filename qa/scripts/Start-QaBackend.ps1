<#
.SYNOPSIS
Starts the backend API (launch profile https) against the isolated QA database.

.DESCRIPTION
The connection string is overridden only for this process through the
ConnectionStrings__WarehouseDb environment variable and the
--ConnectionStrings:WarehouseDb command-line argument. User secrets, appsettings
and production code are not changed. Refuses to start when 7163/5065 are taken.
#>
[CmdletBinding()]
param([string]$LogFile)

$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'QaCommon.psm1') -Force

$cfg = Get-QaConfig
$paths = Get-QaPaths
Assert-QaPortFree -Port 7163, 5065 -Service 'backend'

$db = @(Invoke-QaSql -Query 'SELECT name FROM sys.databases WHERE name = @n' -Parameters @{ n = $cfg.WMS_QA_DB })
if ($db.Count -eq 0) { throw "QA database $($cfg.WMS_QA_DB) does not exist. Run New-QaDatabase.ps1 first." }

$connectionString = Get-QaConnectionString
$env:ConnectionStrings__WarehouseDb = $connectionString
$project = Join-Path $paths.RepoRoot 'backend\Warehouse.Api\Warehouse.Api.csproj'
if (-not $LogFile) { $LogFile = Join-Path $paths.Logs 'backend.log' }
New-Item -ItemType Directory -Force -Path (Split-Path $LogFile) | Out-Null

# The command-line value has the highest configuration precedence and makes the
# target database visible in the Warehouse.Api.exe command line for the isolation guard.
Write-Host "Backend -> database [$($cfg.WMS_QA_DB)], log: $LogFile"
& cmd.exe /c "dotnet run --project `"$project`" --launch-profile https -- `"--ConnectionStrings:WarehouseDb=$connectionString`" > `"$LogFile`" 2>&1"
