# QA-only helpers for a temporary test account whose passwords are kept DPAPI-encrypted in %TEMP%\m04pwd.
# Passwords are never written to the console, reports or logs.

if (-not (Get-Module QaMobile)) { Import-Module (Join-Path $PSScriptRoot 'QaMobile.psm1') -Global }

$script:Dir = Join-Path $env:TEMP 'm04pwd'

# Obsługuję ten etap procesu QA.
function Get-TmpEmail { (Get-Content (Join-Path $script:Dir 'email.txt') -Raw).Trim() }

# Obsługuję ten etap procesu QA.
function Get-TmpSecure([ValidateSet('p0', 'p1', 'p2')][string]$Name) {
    Get-Content (Join-Path $script:Dir "$Name.sec") | ConvertTo-SecureString
}

# Obsługuję ten etap procesu QA.
function Enter-TmpSecret {
    param(
        [Parameter(Mandatory = $true)][ValidateSet('p0', 'p1', 'p2')][string]$Name,
        [Parameter(Mandatory = $true)][string]$Label
    )
    $f = Find-MField -Label $Label
    Invoke-MTapXY $f.X $f.Y
    Start-Sleep -Milliseconds 400
    Clear-MFocused
    $text = ConvertTo-MInputText ([Net.NetworkCredential]::new('', (Get-TmpSecure $Name)).Password)
    try { Invoke-MShellStdin "input text $text" | Out-Null } finally { $text = $null }
    Start-Sleep -Milliseconds 400
}

# Obsługuję ten etap procesu QA.
function Get-TmpFieldMasked([Parameter(Mandatory = $true)][string]$Label) {
    $ui = Get-MUi
    $node = $ui.SelectNodes('//node') | Where-Object {
        $_.class -match 'EditText' -and ($_.'content-desc' -eq $Label -or $_.hint -eq $Label)
    } | Select-Object -First 1
    if (-not $node) { throw "Field not found: $Label" }
    [pscustomobject]@{ Label = $Label; Password = $node.password; Length = $node.text.Length }
}

# Obsługuję ten etap procesu QA.
function Invoke-TmpLogin {
    param([Parameter(Mandatory = $true)][ValidateSet('p0', 'p1', 'p2')][string]$Name)
    $email = Get-TmpEmail
    Set-MField -Label 'Adres e-mail' -Value $email -Hide
    Start-Sleep -Milliseconds 800
    Enter-TmpSecret -Name $Name -Label 'Hasło'
    Invoke-MKey ESC | Out-Null
    Start-Sleep -Milliseconds 600
    $emailField = Find-MField -Label 'Adres e-mail'
    if ($emailField.Text -ne $email) {
        Invoke-MTapXY $emailField.X $emailField.Y
        Start-Sleep -Milliseconds 300
        Clear-MFocused
        Invoke-MKey ESC | Out-Null
        throw 'E-mail field does not contain the expected login; aborted before submit'
    }
    if ((Get-TmpFieldMasked 'Hasło').Password -ne 'true') { throw 'Password field is not masked; aborted before submit' }
    Invoke-MTap -Text 'Zaloguj się' -Class Button | Out-Null
}

Export-ModuleMember -Function Get-TmpEmail, Enter-TmpSecret, Get-TmpFieldMasked, Invoke-TmpLogin
