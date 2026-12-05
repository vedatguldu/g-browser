param(
    [string]$SetupExe = ".\G-Browser-Setup-x64.exe",
    [string]$ExpectedVersion = "",
    [int]$WindowTimeoutSeconds = 45
)

$ErrorActionPreference = "Stop"

Write-Host "=== [1/4] Verifying Windows Installer Artifact ==="
$resolvedSetup = (Resolve-Path $SetupExe).Path
$fileInfo = Get-Item $resolvedSetup
if ($fileInfo.Length -lt 10MB) {
    throw "Installer $resolvedSetup is unexpectedly small ($($fileInfo.Length) bytes)."
}
$headerBytes = [System.IO.File]::ReadAllBytes($resolvedSetup)[0..1]
if ($headerBytes[0] -ne 0x4D -or $headerBytes[1] -ne 0x5A) {
    throw "Installer $resolvedSetup does not have a valid PE (MZ) header."
}
Write-Host ("  Installer verified: {0} ({1:N2} MB)" -f $resolvedSetup, ($fileInfo.Length / 1MB))

Write-Host "=== [2/4] Running Silent Installation (/S) ==="
$installProc = Start-Process -FilePath $resolvedSetup -ArgumentList "/S" -Wait -PassThru
if ($installProc.ExitCode -ne 0) {
    throw "Silent install failed with exit code $($installProc.ExitCode)."
}

$installDir = Join-Path $env:LOCALAPPDATA "Programs\G-Browser"
$requiredFiles = @(
    "g-browser.exe",
    "uninstall.exe",
    "application.ini",
    "chrome.manifest",
    "noraneko-devdir\noraneko.manifest",
    "browser\defaults\preferences\zzz-floorp.js",
    "distribution\policies.json"
)
foreach ($rel in $requiredFiles) {
    $full = Join-Path $installDir $rel
    if (-not (Test-Path $full)) {
        throw "Expected installed file missing: $full"
    }
}
Write-Host "  All required installed files verified in $installDir"

$uninstallKey = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\G-Browser"
if (-not (Test-Path $uninstallKey)) {
    throw "Uninstall registry key missing: $uninstallKey"
}
$regProps = Get-ItemProperty $uninstallKey
if ($regProps.DisplayName -ne "G-Browser") {
    throw "Unexpected registry DisplayName: '$($regProps.DisplayName)'"
}
if ($ExpectedVersion -and $regProps.DisplayVersion -ne $ExpectedVersion) {
    throw "Registry DisplayVersion '$($regProps.DisplayVersion)' does not match expected '$ExpectedVersion'"
}
Write-Host "  Registry verified: DisplayName='$($regProps.DisplayName)', DisplayVersion='$($regProps.DisplayVersion)'"

Write-Host "=== [3/4] Launching G-Browser & Inspecting Windows UI Automation Tree ==="
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes

$tempProfile = Join-Path $env:TEMP ("gbrowser-uia-smoke-" + [Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $tempProfile -Force | Out-Null

# Enable Gecko OS accessibility tree explicitly so UIA clients always receive full semantics
$userJs = Join-Path $tempProfile "user.js"
Set-Content -Path $userJs -Encoding UTF8 -Value @(
    'user_pref("accessibility.force_disabled", -1);',
    'user_pref("browser.shell.checkDefaultBrowser", false);',
    'user_pref("browser.startup.homepage_override.mstone", "ignore");',
    'user_pref("floorp.browser.welcome.page.shown", true);',
    'user_pref("floorp.releaseNotes.promptShown", true);',
    'user_pref("floorp.releaseNotes.choiceConfirmed", true);',
    'user_pref("floorp.releaseNotes.mode", "disabled");'
)

$exePath = Join-Path $installDir "g-browser.exe"
$proc = Start-Process -FilePath $exePath -ArgumentList @("-profile", $tempProfile, "--no-remote", "about:blank") -PassThru
$rootElement = $null
$windowTitle = ""

try {
    $deadline = (Get-Date).AddSeconds($WindowTimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        if ($proc.HasExited) {
            throw "g-browser.exe exited prematurely with code $($proc.ExitCode)."
        }

        $root = [System.Windows.Automation.AutomationElement]::RootElement
        $pidCond = New-Object System.Windows.Automation.PropertyCondition(
            [System.Windows.Automation.AutomationElement]::ProcessIdProperty,
            $proc.Id
        )
        $winCond = New-Object System.Windows.Automation.PropertyCondition(
            [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
            [System.Windows.Automation.ControlType]::Window
        )
        $andCond = New-Object System.Windows.Automation.AndCondition($pidCond, $winCond)
        $matches = $root.FindAll([System.Windows.Automation.TreeScope]::Children, $andCond)

        foreach ($el in $matches) {
            $name = $el.Current.Name
            if ($name -and $name.Trim().Length -gt 0) {
                $rootElement = $el
                $windowTitle = $name
                break
            }
        }
        if ($rootElement -ne $null -and $windowTitle -match "G-Browser") {
            break
        }
        Start-Sleep -Milliseconds 500
    }

    if ($rootElement -eq $null) {
        throw "Timed out waiting for G-Browser top-level UI Automation window (PID $($proc.Id))."
    }

    Write-Host "  UIA Main Window Found: Name='$windowTitle', ClassName='$($rootElement.Current.ClassName)', ControlType='$($rootElement.Current.ControlType.ProgrammaticName)'"

    if ($windowTitle -notmatch "G-Browser") {
        throw "Main window title does not contain 'G-Browser': '$windowTitle'"
    }
    if ($windowTitle -match "Floorp|Ablaze") {
        throw "Brand leak detected in live Windows window title: '$windowTitle'"
    }

    # Wait briefly for chrome XUL/UIA subtree to populate
    Start-Sleep -Seconds 3
    $descendants = $rootElement.FindAll(
        [System.Windows.Automation.TreeScope]::Descendants,
        [System.Windows.Automation.Condition]::TrueCondition
    )
    $descCount = $descendants.Count
    $namedControls = New-Object System.Collections.Generic.List[string]
    $interactiveTypes = @("ControlType.Button", "ControlType.Edit", "ControlType.TabItem", "ControlType.MenuItem", "ControlType.ToolBar")
    $interactiveCount = 0

    for ($i = 0; $i -lt [Math]::Min($descCount, 300); $i++) {
        try {
            $item = $descendants[$i]
            $ct = $item.Current.ControlType.ProgrammaticName
            $nm = $item.Current.Name
            if ($interactiveTypes -contains $ct) {
                $interactiveCount++
                if ($nm -and $namedControls.Count -lt 12) {
                    $namedControls.Add("$ct`: $nm")
                }
            }
        } catch {
            # Transient UIA element invalidated during live render
        }
    }

    Write-Host "  UIA Accessibility Tree Descendants: $descCount (Interactive sampled: $interactiveCount)"
    if ($namedControls.Count -gt 0) {
        Write-Host "  Sample Accessible Controls:"
        foreach ($nc in $namedControls) {
            Write-Host "    - $nc"
        }
    }

    if ($descCount -lt 5) {
        throw "UI Automation accessibility tree appears empty or unresponsive (only $descCount descendants)."
    }

    Write-Host "=== [4/4] Windows Installation & UI Automation Smoke Test PASSED ==="
} finally {
    if ($proc -and -not $proc.HasExited) {
        Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 2
    }
    Get-Process -Name "g-browser" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
    if (Test-Path $tempProfile) {
        Remove-Item -Path $tempProfile -Recurse -Force -ErrorAction SilentlyContinue
    }
}
