<#
Fast adb/uiautomator helpers for mobile E2E (stage 04).
adb is started directly with a hard timeout (no PowerShell jobs).
Secrets are typed from the DPAPI store and are never returned or logged.
#>
Set-StrictMode -Version 2.0
Import-Module (Join-Path $PSScriptRoot 'QaCommon.psm1')

$script:Adb = Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'
$script:Device = 'emulator-5554'
$script:Out = Join-Path (Split-Path -Parent $PSScriptRoot) 'artifacts\mobile-04'
$script:Steps = New-Object System.Collections.Generic.List[object]

# Obsługuję ten etap procesu QA.
function Get-MOut { $script:Out }

# Obsługuję ten etap procesu QA.
function Invoke-MAdb {
    param([Parameter(Mandatory = $true)][string]$ArgLine, [int]$TimeoutMs = 20000, [string]$OutFile)
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $script:Adb
    $psi.Arguments = "-s $script:Device $ArgLine"
    $psi.UseShellExecute = $false
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.CreateNoWindow = $true
    if (-not $OutFile) { $psi.StandardOutputEncoding = [System.Text.Encoding]::UTF8 }
    $p = [System.Diagnostics.Process]::Start($psi)
    $fs = $null
    try {
        if ($OutFile) {
            $fs = [System.IO.File]::Create($OutFile)
            $task = $p.StandardOutput.BaseStream.CopyToAsync($fs)
        }
        else { $task = $p.StandardOutput.ReadToEndAsync() }
        $err = $p.StandardError.ReadToEndAsync()
        if (-not $p.WaitForExit($TimeoutMs)) {
            try { $p.Kill() } catch { }
            throw "adb timeout after $TimeoutMs ms: $ArgLine"
        }
        $task.Wait()
        if (-not $OutFile) { ($task.Result + $err.Result).TrimEnd() }
    }
    finally {
        if ($fs) { $fs.Dispose() }
        $p.Dispose()
    }
}

# Obsługuję ten etap procesu QA.
function Invoke-MShell([string]$Command, [int]$TimeoutMs = 20000) {
    if ($Command.Contains('"')) { throw 'Shell command must not contain double quotes.' }
    Invoke-MAdb -ArgLine "shell `"$Command`"" -TimeoutMs $TimeoutMs
}

# Obsługuję ten etap procesu QA.
function Get-MUi {
    $r = Invoke-MShell 'uiautomator dump /sdcard/qa-m.xml' 30000
    if ($r -notmatch 'dumped') { Start-Sleep -Milliseconds 700; $r = Invoke-MShell 'uiautomator dump /sdcard/qa-m.xml' 30000 }
    $raw = Invoke-MAdb -ArgLine 'exec-out cat /sdcard/qa-m.xml'
    $start = $raw.IndexOf('<?xml')
    if ($start -lt 0) { throw "uiautomator dump failed: $r $raw" }
    [xml]$raw.Substring($start)
}

# Obsługuję ten etap procesu QA.
function ConvertTo-MNode($n) {
    $x1 = 0; $y1 = 0; $x2 = 0; $y2 = 0
    if ($n.bounds -match '\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]') {
        $x1 = [int]$Matches[1]; $y1 = [int]$Matches[2]; $x2 = [int]$Matches[3]; $y2 = [int]$Matches[4]
    }
    [pscustomobject]@{
        Text = [string]$n.text; Desc = [string]$n.'content-desc'; Hint = [string]$n.hint
        Class = ([string]$n.class -replace '^android\.(widget|view)\.', ''); Id = [string]$n.'resource-id'
        Click = $n.clickable -eq 'true'; Enabled = $n.enabled -eq 'true'; Selected = $n.selected -eq 'true'
        Checked = $n.checked -eq 'true'; Focused = $n.focused -eq 'true'; Scroll = $n.scrollable -eq 'true'
        Password = $n.password -eq 'true'
        X1 = $x1; Y1 = $y1; X2 = $x2; Y2 = $y2; X = [int](($x1 + $x2) / 2); Y = [int](($y1 + $y2) / 2)
    }
}

# Obsługuję ten etap procesu QA.
function Get-MNodes([xml]$Ui) {
    if (-not $Ui) { $Ui = Get-MUi }
    foreach ($n in $Ui.SelectNodes('//node')) { ConvertTo-MNode $n }
}

# Obsługuję ten etap procesu QA.
function Show-M([xml]$Ui, [switch]$All) {
    foreach ($n in Get-MNodes $Ui) {
        if ($All -or $n.Text -or $n.Desc -or $n.Class -match 'EditText|CheckBox|Switch' -or $n.Scroll) {
            $flags = @()
            if ($n.Click) { $flags += 'C' }
            if (-not $n.Enabled) { $flags += 'DIS' }
            if ($n.Selected) { $flags += 'SEL' }
            if ($n.Checked) { $flags += 'CHK' }
            if ($n.Focused) { $flags += 'FOC' }
            if ($n.Scroll) { $flags += 'SCROLL' }
            $label = if ($n.Desc -and $n.Desc -ne $n.Text) { "[$($n.Desc)] " } else { '' }
            '{0},{1}-{2},{3} {4} {5} {6}{7}' -f $n.X1, $n.Y1, $n.X2, $n.Y2, $n.Class, ($flags -join '/'), $label, ($n.Text -replace "`n", ' / ')
        }
    }
}

# Obsługuję ten etap procesu QA.
function Find-M {
    param([Parameter(Mandatory = $true)][string]$Text, [switch]$Contains, [xml]$Ui, [string]$Class)
    $all = @(Get-MNodes $Ui)
    @($all | Where-Object {
            $hit = if ($Contains) { $_.Text.Contains($Text) -or $_.Desc.Contains($Text) } else { $_.Text -eq $Text -or $_.Desc -eq $Text }
            $hit -and (-not $Class -or $_.Class -match $Class)
        })
}

# Obsługuję ten etap procesu QA.
function Invoke-MTapXY([int]$X, [int]$Y) { Invoke-MShell "input tap $X $Y" | Out-Null }

# Obsługuję ten etap procesu QA.
function Invoke-MTap {
    param([Parameter(Mandatory = $true)][string]$Text, [switch]$Contains, [int]$Index = 0, [xml]$Ui, [string]$Class)
    $nodes = @(Find-M -Text $Text -Contains:$Contains -Ui $Ui -Class $Class)
    $clickable = @($nodes | Where-Object { $_.Click })
    if ($clickable.Count -gt $Index) { $nodes = $clickable }
    if ($nodes.Count -le $Index) { throw "UI element not found: $Text" }
    $n = $nodes[$Index]
    Invoke-MTapXY $n.X $n.Y
    $n
}

# Obsługuję ten etap procesu QA.
function Invoke-MKey([string]$Key) {
    $codes = @{ BACK = 4; HOME = 3; ENTER = 66; ESC = 111; RECENTS = 187; TAB = 61; DEL = 67; WAKE = 224; SLEEP = 223 }
    $code = if ($codes.ContainsKey($Key)) { $codes[$Key] } else { $Key }
    Invoke-MShell "input keyevent $code" | Out-Null
}

# Obsługuję ten etap procesu QA.
function ConvertTo-MInputText([string]$Value) {
    if ($Value -match "[`'`"\\]") { throw 'Text with quotes or backslashes is not supported by adb input text.' }
    "'" + ($Value -replace ' ', '%s') + "'"
}

# Obsługuję ten etap procesu QA.
function Invoke-MType([string]$Value) { Invoke-MShell ("input text " + (ConvertTo-MInputText $Value)) | Out-Null }

# Obsługuję ten etap procesu QA.
function Clear-MFocused {
    Invoke-MShell 'input keycombination 113 29' | Out-Null
    Invoke-MShell 'input keyevent 67' | Out-Null
    Start-Sleep -Milliseconds 350
}

# Obsługuję ten etap procesu QA.
function Find-MField {
    param([Parameter(Mandatory = $true)][string]$Label, [xml]$Ui, [int]$Index = 0)
    $f = @(Get-MNodes $Ui | Where-Object { $_.Class -match 'EditText' -and ($_.Desc -eq $Label -or $_.Hint -eq $Label -or $_.Text -eq $Label) })
    if ($f.Count -le $Index) { throw "Field not found: $Label" }
    $f[$Index]
}

# Obsługuję ten etap procesu QA.
function Set-MField {
    param([Parameter(Mandatory = $true)][string]$Label, [string]$Value = '', [xml]$Ui, [int]$Index = 0, [switch]$Hide)
    $f = Find-MField -Label $Label -Ui $Ui -Index $Index
    Invoke-MTapXY $f.X $f.Y
    Start-Sleep -Milliseconds 300
    Clear-MFocused
    if ($Value) { Invoke-MType $Value }
    if ($Hide) { Start-Sleep -Milliseconds 200; Invoke-MKey ESC }
}

# Obsługuję ten etap procesu QA.
function Invoke-MShellStdin {
    # Commands sent on stdin are not echoed by adbd's "service requested" log entry.
    param([Parameter(Mandatory = $true)][string]$Command, [int]$TimeoutMs = 20000)
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $script:Adb
    $psi.Arguments = "-s $script:Device shell"
    $psi.UseShellExecute = $false
    $psi.RedirectStandardInput = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.CreateNoWindow = $true
    $p = [System.Diagnostics.Process]::Start($psi)
    try {
        $out = $p.StandardOutput.ReadToEndAsync()
        $err = $p.StandardError.ReadToEndAsync()
        $p.StandardInput.NewLine = "`n"
        $p.StandardInput.WriteLine($Command)
        $p.StandardInput.WriteLine('exit')
        $p.StandardInput.Close()
        if (-not $p.WaitForExit($TimeoutMs)) {
            try { $p.Kill() } catch { }
            throw "adb shell (stdin) timeout after $TimeoutMs ms"
        }
        $out.Wait(); $err.Wait()
        if ($p.ExitCode -ne 0) { throw "adb shell (stdin) failed with exit code $($p.ExitCode)" }
    }
    finally { $Command = $null; $p.Dispose() }
}

# Obsługuję ten etap procesu QA.
function Enter-MSecret {
    param([Parameter(Mandatory = $true)][ValidateSet('admin', 'manager', 'worker')][string]$Role, [string]$Label = 'Hasło')
    $f = Find-MField -Label $Label
    Invoke-MTapXY $f.X $f.Y
    Start-Sleep -Milliseconds 300
    Clear-MFocused
    $cred = Get-QaCredential $Role
    $text = ConvertTo-MInputText $cred.GetNetworkCredential().Password
    try { Invoke-MShellStdin "input text $text" } finally { $text = $null; $cred = $null }
}

# Obsługuję ten etap procesu QA.
function Get-MEmail([ValidateSet('admin', 'manager', 'worker')][string]$Role) { (Get-QaCredential $Role).UserName }

# Obsługuję ten etap procesu QA.
function Invoke-MLogin {
    param([Parameter(Mandatory = $true)][ValidateSet('admin', 'manager', 'worker')][string]$Role, [int]$TimeoutSec = 30)
    $email = Get-MEmail $Role
    Set-MField -Label 'Adres e-mail' -Value $email -Hide
    Start-Sleep -Milliseconds 800
    Enter-MSecret -Role $Role
    Invoke-MKey ESC | Out-Null
    Start-Sleep -Milliseconds 600
    $emailField = Find-MField -Label 'Adres e-mail'
    if ($emailField.Text -ne $email) {
        # The secret may have landed in the plain-text field; wipe it before failing.
        Invoke-MTapXY $emailField.X $emailField.Y
        Start-Sleep -Milliseconds 300
        Clear-MFocused
        Invoke-MKey ESC | Out-Null
        throw "E-mail field does not contain the expected login; aborted before submit"
    }
    Invoke-MTap -Text 'Zaloguj się' -Class Button | Out-Null
    $start = Get-Date
    while (((Get-Date) - $start).TotalSeconds -lt $TimeoutSec) {
        Start-Sleep -Milliseconds 800
        if (@(Find-M -Text 'Witaj' -Contains).Count -gt 0) { return [math]::Round(((Get-Date) - $start).TotalSeconds, 1) }
    }
    throw "Login as $Role did not reach the dashboard within $TimeoutSec s"
}

# Obsługuję ten etap procesu QA.
function Invoke-MSwipe {
    param([ValidateSet('Up', 'Down')][string]$Direction = 'Up', [int]$Distance = 1000, [int]$Ms = 500)
    $y1 = 1900; $y2 = $y1 - $Distance
    if ($Direction -eq 'Down') { $y2 = 1900; $y1 = 1900 - $Distance }
    Invoke-MShell "input swipe 540 $y1 540 $y2 $Ms" | Out-Null
    Start-Sleep -Milliseconds 450
}

# Obsługuję ten etap procesu QA.
function Find-MScroll {
    param([Parameter(Mandatory = $true)][string]$Text, [switch]$Contains, [int]$Max = 8, [ValidateSet('Up', 'Down')][string]$Direction = 'Up', [int]$MaxY = 2180)
    for ($i = 0; $i -le $Max; $i++) {
        $ui = Get-MUi
        $hit = @(Find-M -Text $Text -Contains:$Contains -Ui $ui | Where-Object { $_.Y -gt 300 -and $_.Y -lt $MaxY })
        if ($hit.Count -gt 0) { return $hit }
        Invoke-MSwipe -Direction $Direction -Distance 700
    }
    throw "Not found after scrolling: $Text"
}

# Obsługuję ten etap procesu QA.
function Wait-M {
    param([Parameter(Mandatory = $true)][string]$Text, [switch]$Contains, [int]$TimeoutSeconds = 20)
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    do {
        $hit = @(Find-M -Text $Text -Contains:$Contains)
        if ($hit.Count -gt 0) { return $hit }
        Start-Sleep -Milliseconds 600
    } while ((Get-Date) -lt $deadline)
    throw "Timeout ${TimeoutSeconds}s waiting for: $Text"
}

# Obsługuję ten etap procesu QA.
function Save-MShot([Parameter(Mandatory = $true)][string]$Name) {
    New-Item -ItemType Directory -Force -Path $script:Out | Out-Null
    if ($Name -notmatch '\.png$') { $Name = "$Name.png" }
    $path = Join-Path $script:Out $Name
    Invoke-MAdb -ArgLine 'exec-out screencap -p' -OutFile $path -TimeoutMs 30000
    $path
}

# Obsługuję ten etap procesu QA.
function Get-MFocus { (Invoke-MShell 'dumpsys window displays | grep -E mCurrentFocus') -replace '\s+', ' ' }

# Obsługuję ten etap procesu QA.
function Get-MAppPid { Invoke-MShell 'pidof pl.warehouse.mobile' }

# Obsługuję ten etap procesu QA.
function Get-MTexts([xml]$Ui) {
    @(Get-MNodes $Ui | Where-Object { $_.Text } | ForEach-Object { $_.Text -replace "`n", ' / ' })
}

# Obsługuję ten etap procesu QA.
function Add-MStep {
    param([string]$Id, [string]$Module, [string]$Name, [ValidateSet('PASS', 'FAIL', 'BLOCKED', 'NOT RUN', 'INFO')][string]$Status, [string]$Evidence, [string]$Note)
    $step = [pscustomobject]@{ Time = (Get-Date).ToString('HH:mm:ss'); Id = $Id; Module = $Module; Name = $Name; Status = $Status; Evidence = $Evidence; Note = $Note }
    $file = Join-Path $script:Out 'steps.jsonl'
    New-Item -ItemType Directory -Force -Path $script:Out | Out-Null
    [System.IO.File]::AppendAllText($file, ($step | ConvertTo-Json -Compress) + "`n", (New-Object System.Text.UTF8Encoding($false)))
    $step
}

Export-ModuleMember -Function *
