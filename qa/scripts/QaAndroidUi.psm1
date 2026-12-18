<#
Android UI helpers for manual-like QA steps on the emulator (adb + uiautomator).
Every adb call goes through Invoke-QaAdb, so a hanging device never blocks a session.
#>
Set-StrictMode -Version 2.0
Import-Module (Join-Path $PSScriptRoot 'QaCommon.psm1')

# Pobieram dane potrzebne do testów QA.
function Get-QaUi {
    param([int]$TimeoutSeconds = 30)
    Invoke-QaAdb -Arguments 'shell', 'uiautomator dump /sdcard/qa-window.xml' -TimeoutSeconds $TimeoutSeconds | Out-Null
    $raw = (Invoke-QaAdb -Arguments 'shell', 'cat /sdcard/qa-window.xml' -TimeoutSeconds $TimeoutSeconds) -join "`n"
    $start = $raw.IndexOf('<?xml')
    if ($start -lt 0) { throw "uiautomator dump failed: $raw" }
    [xml]$raw.Substring($start)
}

# Obsługuję ten etap procesu QA.
function Show-QaUi {
    $ui = Get-QaUi
    foreach ($node in $ui.SelectNodes('//node')) {
        if ($node.text -or $node.'content-desc' -or $node.class -match 'EditText|CheckBox') {
            '{0} | {1} | click={2} | en={3} | {4} | {5}' -f $node.bounds, ($node.class -replace 'android\.(widget|view)\.', ''),
                $node.clickable, $node.enabled, $node.'content-desc', $node.text
        }
    }
}

# Obsługuję ten etap procesu QA.
function Find-QaUiNode {
    param([Parameter(Mandatory = $true)][string]$Text, [switch]$Contains, [xml]$Ui)
    if (-not $Ui) { $Ui = Get-QaUi }
    @($Ui.SelectNodes('//node') | Where-Object {
            if ($Contains) { ($_.text -and $_.text.Contains($Text)) -or ($_.'content-desc' -and $_.'content-desc'.Contains($Text)) }
            else { $_.text -eq $Text -or $_.'content-desc' -eq $Text }
        })
}

# Pobieram dane potrzebne do testów QA.
function Get-QaNodeCenter($Node) {
    if ($Node.bounds -match '\[(\d+),(\d+)\]\[(\d+),(\d+)\]') {
        return @([int](([int]$Matches[1] + [int]$Matches[3]) / 2), [int](([int]$Matches[2] + [int]$Matches[4]) / 2))
    }
    throw "Unexpected bounds: $($Node.bounds)"
}

# Uruchamiam krok przygotowania środowiska QA.
function Invoke-QaTap {
    param([Parameter(Mandatory = $true)][string]$Text, [switch]$Contains, [int]$Index = 0)
    $nodes = @(Find-QaUiNode -Text $Text -Contains:$Contains)
    if ($nodes.Count -le $Index) { throw "UI element not found: $Text" }
    $c = Get-QaNodeCenter $nodes[$Index]
    Invoke-QaAdb -Arguments 'shell', "input tap $($c[0]) $($c[1])" -TimeoutSeconds 15 | Out-Null
}

# Obsługuję ten etap procesu QA.
function Wait-QaUiText {
    param([Parameter(Mandatory = $true)][string]$Text, [switch]$Contains, [int]$TimeoutSeconds = 30)
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    do {
        $nodes = @(Find-QaUiNode -Text $Text -Contains:$Contains)
        if ($nodes.Count -gt 0) { return $nodes }
        Start-Sleep -Seconds 1
    } while ((Get-Date) -lt $deadline)
    throw "Timed out after ${TimeoutSeconds}s waiting for UI text: $Text"
}

# Uruchamiam krok przygotowania środowiska QA.
function Invoke-QaSwipe {
    param([ValidateSet('Up', 'Down')][string]$Direction = 'Up')
    $arguments = if ($Direction -eq 'Up') { 'input swipe 530 1900 530 900 600' } else { 'input swipe 530 700 530 1900 600' }
    Invoke-QaAdb -Arguments 'shell', $arguments -TimeoutSeconds 15 | Out-Null
}

# Obsługuję ten etap procesu QA.
function Save-QaScreen {
    param([Parameter(Mandatory = $true)][string]$Name)
    $paths = Get-QaPaths
    $dir = Join-Path $paths.Artifacts 'screenshots'
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
    if ($Name -notmatch '\.png$') { $Name = "$Name.png" }
    $target = Join-Path $dir $Name
    Invoke-QaAdb -Arguments 'shell', 'screencap -p /sdcard/qa-screen.png' -TimeoutSeconds 30 | Out-Null
    Invoke-QaAdb -Arguments 'pull', '/sdcard/qa-screen.png', $target -TimeoutSeconds 30 | Out-Null
    Invoke-QaAdb -Arguments 'shell', 'rm /sdcard/qa-screen.png' -TimeoutSeconds 15 | Out-Null
    $target
}

Export-ModuleMember -Function *
