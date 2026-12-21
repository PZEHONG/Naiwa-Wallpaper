[CmdletBinding()]
param([switch]$Preview, [switch]$Check)
$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT' -or ![Environment]::Is64BitOperatingSystem) {
    throw 'Naiwa Wallpaper 2.0 requires 64-bit Windows 10 or 11.'
}
& "$PSScriptRoot\build.ps1"
$exe = Join-Path $PSScriptRoot 'dist\Naiwa-Wallpaper\Naiwa.exe'
if ($Check) {
    $result = Start-Process -FilePath $exe -ArgumentList '--check' -WindowStyle Hidden -PassThru -Wait
    if ($result.ExitCode -ne 0) { throw "Desktop test failed ($($result.ExitCode)). Check %LOCALAPPDATA%\NaiwaWallpaper\check.log" }
    Write-Output 'Desktop self-test passed. The test instance has exited.'
} elseif ($Preview) {
    Start-Process -FilePath $exe -ArgumentList '--preview'
} else {
    Start-Process -FilePath $exe -WindowStyle Hidden
}
