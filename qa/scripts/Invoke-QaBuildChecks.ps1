<#
.SYNOPSIS
    Runs the build, test and dependency checks for one part of the system.

.DESCRIPTION
    Every command is executed exactly as listed, its full output is written to
    qa\artifacts\build\<part>\NN-<id>.log and its exit code and duration are
    appended to qa\artifacts\build\<part>\summary.json.

    The script never updates packages and never changes tracked files:
    - npm ci only recreates node_modules from the committed lock file,
    - build outputs go to ignored folders (bin, obj, dist, android\app\build),
    - coverage, exports and reports go to qa\artifacts\build.

    Web and Mobile require Vite (5173) and Metro (8081) to be stopped first,
    because npm ci cannot replace native files loaded by a running dev server.

.EXAMPLE
    .\qa\scripts\Invoke-QaBuildChecks.ps1 -Part Backend
#>
param(
    [Parameter(Mandatory = $true)][ValidateSet('Backend', 'Web', 'Mobile', 'Android')][string]$Part,
    [string[]]$Only
)

$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'QaCommon.psm1') -Force

$paths = Get-QaPaths
$repo = $paths.RepoRoot
$outDir = Join-Path $paths.Artifacts "build\$($Part.ToLowerInvariant())"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$summaryPath = Join-Path $outDir 'summary.json'

$commonEnv = @{
    DOTNET_CLI_UI_LANGUAGE        = 'en-US'
    DOTNET_CLI_TELEMETRY_OPTOUT   = '1'
    DOTNET_NOLOGO                 = '1'
    MSBUILDTERMINALLOGGER         = 'off'
    NO_COLOR                      = '1'
    FORCE_COLOR                   = '0'
    NPM_CONFIG_FUND               = 'false'
    NPM_CONFIG_UPDATE_NOTIFIER    = 'false'
    CI                            = '1'
    EXPO_NO_TELEMETRY             = '1'
}

# Uruchamiam krok przygotowania środowiska QA.
function Invoke-QaStep {
    param(
        [Parameter(Mandatory = $true)][string]$Id,
        [Parameter(Mandatory = $true)][string]$WorkingDirectory,
        [Parameter(Mandatory = $true)][string]$Command,
        [hashtable]$Environment = @{}
    )

    $index = '{0:D2}' -f ($script:stepNo++)
    $log = Join-Path $outDir "$index-$Id.log"
    $vars = @{}
    foreach ($k in $commonEnv.Keys) { $vars[$k] = $commonEnv[$k] }
    foreach ($k in $Environment.Keys) { $vars[$k] = $Environment[$k] }

    $previous = @{}
    foreach ($k in $vars.Keys) {
        $previous[$k] = [Environment]::GetEnvironmentVariable($k, 'Process')
        [Environment]::SetEnvironmentVariable($k, $vars[$k], 'Process')
    }

    $started = Get-Date
    Push-Location $WorkingDirectory
    try {
        $header = "# QA step: $Id`r`n# Directory: $WorkingDirectory`r`n# Command: $Command`r`n# Started: $($started.ToString('yyyy-MM-dd HH:mm:ss zzz'))`r`n"
        [IO.File]::WriteAllText($log, $header, (New-Object Text.UTF8Encoding($false)))
        & cmd.exe /d /c "chcp 65001 >nul & $Command >> `"$log`" 2>&1"
        $exit = $LASTEXITCODE
    }
    finally {
        Pop-Location
        foreach ($k in $previous.Keys) { [Environment]::SetEnvironmentVariable($k, $previous[$k], 'Process') }
    }

    $duration = [math]::Round(((Get-Date) - $started).TotalSeconds, 1)
    [IO.File]::AppendAllText($log, "`r`n# Exit code: $exit`r`n# Duration: ${duration}s`r`n", (New-Object Text.UTF8Encoding($false)))

    $result = [pscustomobject]@{
        Step            = $index
        Id              = $Id
        Command         = $Command
        Directory       = $WorkingDirectory.Replace($repo, '.')
        ExitCode        = $exit
        DurationSeconds = $duration
        StartedAt       = $started.ToString('yyyy-MM-dd HH:mm:ss zzz')
        Log             = $log.Replace($repo, '.')
    }
    $script:results += $result
    ConvertTo-Json -InputObject @($script:results) -Depth 3 | Set-Content -Path $summaryPath -Encoding UTF8
    "[{0}] {1,-32} exit={2,-4} {3,7}s  {4}" -f $index, $Id, $exit, $duration, $result.Log
}

# Sprawdzam działanie elementu środowiska QA.
function Test-ShouldRun([string]$Id) {
    -not $Only -or $Only -contains $Id
}

$script:stepNo = 1
$script:results = @()
if ($Only -and (Test-Path $summaryPath)) {
    $script:results = @((Get-Content $summaryPath -Raw | ConvertFrom-Json) | ForEach-Object { $_ })
    $script:stepNo = $script:results.Count + 1
}
else {
    Get-ChildItem $outDir -Filter '*.log' -ErrorAction SilentlyContinue | Remove-Item -Force
}

switch ($Part) {
    'Backend' {
        $dir = Join-Path $repo 'backend'
        $tests = Join-Path $outDir 'TestResults'
        $coverage = Join-Path $outDir 'coverage'
        $efArgs = '--project Warehouse.Infrastructure --startup-project Warehouse.Api --configuration Release --no-build'
        $qaCs = Get-QaConnectionString

        $steps = @(
            @{ Id = 'dotnet-info'; Command = 'dotnet --info' },
            @{ Id = 'restore'; Command = 'dotnet restore Warehouse.sln' },
            @{ Id = 'build-release'; Command = 'dotnet build Warehouse.sln -c Release' },
            @{ Id = 'build-release-full'; Command = 'dotnet build Warehouse.sln -c Release --no-incremental' },
            @{ Id = 'test-release'; Command = "dotnet test Warehouse.sln -c Release --logger `"trx;LogFileName=tests-release.trx`" --results-directory `"$tests`"" },
            @{ Id = 'test-coverage'; Command = "dotnet test Warehouse.sln -c Release --no-build --collect:`"XPlat Code Coverage`" --logger `"trx;LogFileName=tests-coverage.trx`" --results-directory `"$coverage`"" },
            @{ Id = 'list-vulnerable'; Command = 'dotnet list Warehouse.sln package --vulnerable --include-transitive' },
            @{ Id = 'list-vulnerable-json'; Command = 'dotnet list Warehouse.sln package --vulnerable --include-transitive --format json' },
            @{ Id = 'list-deprecated'; Command = 'dotnet list Warehouse.sln package --deprecated --include-transitive' },
            @{ Id = 'list-outdated'; Command = 'dotnet list Warehouse.sln package --outdated' },
            @{ Id = 'list-outdated-transitive-json'; Command = 'dotnet list Warehouse.sln package --outdated --include-transitive --format json' },
            @{ Id = 'tool-restore'; Command = 'dotnet tool restore' },
            @{ Id = 'ef-migrations-list'; Command = "dotnet ef migrations list $efArgs --connection `"$qaCs`"" },
            @{ Id = 'ef-has-pending-model-changes'; Command = "dotnet ef migrations has-pending-model-changes $efArgs" },
            @{ Id = 'ef-migrations-script'; Command = "dotnet ef migrations script --idempotent $efArgs --output `"$(Join-Path $outDir 'migrations-idempotent.sql')`"" }
        )
        foreach ($s in $steps) {
            if (Test-ShouldRun $s.Id) { Invoke-QaStep -Id $s.Id -WorkingDirectory $dir -Command $s.Command }
        }

        if (Test-ShouldRun 'coverage-report') {
            $cobertura = Get-ChildItem $coverage -Recurse -Filter 'coverage.cobertura.xml' -ErrorAction SilentlyContinue |
                Sort-Object LastWriteTime | Select-Object -Last 1
            if ($cobertura) {
                Invoke-QaStep -Id 'coverage-report' -WorkingDirectory $dir -Command "reportgenerator `"-reports:$($cobertura.FullName)`" `"-targetdir:$(Join-Path $outDir 'coverage-report')`" `"-reporttypes:Html;TextSummary`""
                Invoke-QaStep -Id 'coverage-report-no-migrations' -WorkingDirectory $dir -Command "reportgenerator `"-reports:$($cobertura.FullName)`" `"-targetdir:$(Join-Path $outDir 'coverage-report-no-migrations')`" `"-reporttypes:TextSummary`" `"-classfilters:-*.Migrations.*`""
            }
            else {
                'coverage.cobertura.xml not found - coverage report skipped.'
            }
        }
    }

    { $_ -in 'Web', 'Mobile' } {
        $port = if ($Part -eq 'Web') { 5173 } else { 8081 }
        $listener = Get-QaListener $port
        if ($listener) {
            throw "Port $port is used by PID $($listener.Pid) ($($listener.Name)). Stop the dev server before npm ci."
        }
    }

    'Web' {
        $dir = Join-Path $repo 'web'
        $steps = @(
            @{ Id = 'node-version'; Command = 'node --version' },
            @{ Id = 'npm-version'; Command = 'npm --version' },
            @{ Id = 'npm-ci'; Command = 'npm ci' },
            @{ Id = 'build'; Command = 'npm run build' },
            @{ Id = 'lint'; Command = 'npm run lint' },
            @{ Id = 'audit'; Command = 'npm audit' },
            @{ Id = 'audit-json'; Command = 'npm audit --json' },
            @{ Id = 'ls-all'; Command = 'npm ls --all' },
            @{ Id = 'outdated'; Command = 'npm outdated' }
        )
        foreach ($s in $steps) {
            if (Test-ShouldRun $s.Id) { Invoke-QaStep -Id $s.Id -WorkingDirectory $dir -Command $s.Command }
        }
    }

    'Mobile' {
        $dir = Join-Path $repo 'mobile'
        $export = Join-Path $outDir 'export-android'
        $steps = @(
            @{ Id = 'node-version'; Command = 'node --version' },
            @{ Id = 'npm-version'; Command = 'npm --version' },
            @{ Id = 'npm-ci'; Command = 'npm ci' },
            @{ Id = 'typecheck'; Command = 'npm run typecheck' },
            @{ Id = 'audit'; Command = 'npm audit' },
            @{ Id = 'audit-json'; Command = 'npm audit --json' },
            @{ Id = 'expo-doctor'; Command = 'npx expo-doctor' },
            @{ Id = 'expo-install-check'; Command = 'npx expo install --check' },
            @{ Id = 'ls-all'; Command = 'npm ls --all' },
            @{ Id = 'outdated'; Command = 'npm outdated' },
            @{ Id = 'eslint-local'; Command = 'npx --no-install eslint --version' },
            @{ Id = 'eslint-ls'; Command = 'npm ls eslint eslint-config-expo' },
            @{ Id = 'expo-config-public'; Command = 'npx expo config --type public --json' },
            @{ Id = 'expo-config-introspect'; Command = 'npx expo config --type introspect --json' },
            @{ Id = 'expo-export-android'; Command = "npx expo export --platform android --output-dir `"$export`"" }
        )
        foreach ($s in $steps) {
            if (Test-ShouldRun $s.Id) { Invoke-QaStep -Id $s.Id -WorkingDirectory $dir -Command $s.Command }
        }
    }

    'Android' {
        $dir = Join-Path $repo 'mobile\android'
        $gradleEnv = @{
            JAVA_HOME    = [Environment]::GetEnvironmentVariable('JAVA_HOME', 'Machine')
            ANDROID_HOME = [Environment]::GetEnvironmentVariable('ANDROID_HOME', 'User')
        }
        if (-not $gradleEnv.JAVA_HOME) { $gradleEnv.JAVA_HOME = [Environment]::GetEnvironmentVariable('JAVA_HOME', 'User') }
        if (-not $gradleEnv.ANDROID_HOME) { $gradleEnv.ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk' }

        $steps = @(
            @{ Id = 'java-version'; Command = '"%JAVA_HOME%\bin\java.exe" -version' },
            @{ Id = 'gradle-version'; Command = 'gradlew.bat --version' },
            @{ Id = 'assemble-debug'; Command = 'gradlew.bat assembleDebug --console=plain --warning-mode summary' },
            @{ Id = 'assemble-release'; Command = 'gradlew.bat assembleRelease --console=plain --warning-mode summary' }
        )
        foreach ($s in $steps) {
            if (Test-ShouldRun $s.Id) { Invoke-QaStep -Id $s.Id -WorkingDirectory $dir -Command $s.Command -Environment $gradleEnv }
        }
    }
}

"Summary: $($summaryPath.Replace($repo, '.'))"
