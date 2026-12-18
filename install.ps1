[CmdletBinding()]
param(
    [switch]$InstallLively,
    [string]$LivelyPath
)

$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') { throw 'This installer requires Windows 10 or 11.' }
$session = (Get-Process -Id $PID).SessionId
$appData = Join-Path $env:LOCALAPPDATA 'Lively Wallpaper'

function Get-LivelyProcess {
    Get-Process -Name Lively -ErrorAction SilentlyContinue |
        Where-Object { $_.SessionId -eq $session } | Select-Object -First 1
}

function Find-LivelyExecutable {
    $running = Get-LivelyProcess
    if ($running.Path) { return $running.Path }
    $locations = @(
        "$env:LOCALAPPDATA\Programs\Lively Wallpaper\Lively.exe"
        "$env:ProgramFiles\Lively Wallpaper\Lively.exe"
        (Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'Lively Wallpaper\Lively.exe')
    )
    foreach ($location in $locations) {
        if (Test-Path -LiteralPath $location -PathType Leaf) { return $location }
    }
}

function Read-LivelyJson([string]$Path) {
    # Layout and settings can be rewritten during startup or a wallpaper change.
    if (Test-Path -LiteralPath $Path -PathType Leaf) {
        try { return (Get-Content -LiteralPath $Path -Raw -Encoding UTF8 | ConvertFrom-Json) }
        catch { return $null }
    }
}

function Test-PrimaryWallpaper([string]$Path) {
    $layout = Read-LivelyJson (Join-Path $appData 'WallpaperLayout.json')
    foreach ($entry in $layout) {
        if ($entry.LivelyInfoPath -eq $Path -and
            ($entry.LivelyScreen.IsPrimary -or $entry.Display.IsPrimary -or
             ($null -eq $entry.LivelyScreen.IsPrimary -and $null -eq $entry.Display.IsPrimary -and @($layout).Count -eq 1))) {
            return $true
        }
    }
    return $false
}

$source = Join-Path $PSScriptRoot 'wallpaper'
$files = @('LivelyInfo.json','index.html','flight.js','landscape.js','meadow.js',
           'model.js','naiwa.js','textures.js','wake.js','cover.jpg','NOTICE.md','LICENSE')

function Get-PackageHash([string]$Folder) {
    $hashes = foreach ($name in $files) {
        (Get-FileHash -LiteralPath (Join-Path $Folder $name) -Algorithm SHA256).Hash
    }
    $sha = [Security.Cryptography.SHA256]::Create()
    try {
        $digest = $sha.ComputeHash([Text.Encoding]::ASCII.GetBytes(($hashes -join '')))
        return [BitConverter]::ToString($digest).Replace('-', '').ToLowerInvariant()
    } finally { $sha.Dispose() }
}

$hash = Get-PackageHash $source
if ($LivelyPath) {
    $LivelyPath = (Get-Item -LiteralPath $LivelyPath).FullName
} else {
    $LivelyPath = Find-LivelyExecutable
}
if (-not $LivelyPath -and (Get-Command Get-AppxPackage -ErrorAction SilentlyContinue)) {
    $store = Get-AppxPackage -Name '*LivelyWallpaper*' | Select-Object -First 1
}
if ($store -or $LivelyPath -match '\\WindowsApps\\') {
    throw 'Lively Store edition detected. Import Naiwa-Wallpaper.zip from Releases in Lively.'
}
if (-not $LivelyPath -and $InstallLively) {
    if (-not (Get-Command winget.exe -ErrorAction SilentlyContinue)) {
        throw 'WinGet is unavailable. Install Lively Wallpaper from its official releases, then retry.'
    }
    & winget.exe install --id rocksdanister.LivelyWallpaper --exact --source winget --silent --accept-package-agreements --accept-source-agreements
    if ($LASTEXITCODE -ne 0) { throw "WinGet failed with exit code $LASTEXITCODE." }
    $LivelyPath = Find-LivelyExecutable
}
if (-not $LivelyPath) { throw 'Use -InstallLively or supply -LivelyPath pointing to Lively.exe.' }

if (-not (Get-LivelyProcess)) {
    Start-Process -FilePath $LivelyPath -WindowStyle Hidden
}
$deadline = [DateTime]::UtcNow.AddSeconds(45)
do {
    $settings = Read-LivelyJson (Join-Path $appData 'Settings.json')
    if ($settings.WallpaperDir) { break }
    Start-Sleep -Milliseconds 500
} while ([DateTime]::UtcNow -lt $deadline)
if (-not $settings.WallpaperDir) { throw 'Open Lively and finish its first launch, then retry.' }

$library = Join-Path $settings.WallpaperDir 'wallpapers'
[IO.Directory]::CreateDirectory($library) | Out-Null
$target = Join-Path $library ('NaiwaDive-' + $hash.Substring(0,16))
if (-not (Test-Path -LiteralPath $target)) {
    # Prepare a complete, verified folder before making it visible in the library.
    $stage = Join-Path $settings.WallpaperDir ('.naiwa-' + [guid]::NewGuid().ToString('N'))
    [IO.Directory]::CreateDirectory($stage) | Out-Null
    try {
        foreach ($name in $files) {
            Copy-Item -LiteralPath (Join-Path $source $name) -Destination $stage
        }
        if ((Get-PackageHash $stage) -ne $hash) { throw 'Wallpaper copy failed verification.' }
        try { [IO.Directory]::Move($stage, $target) }
        catch { if (-not (Test-Path -LiteralPath $target)) { throw } }
    } finally {
        if (Test-Path -LiteralPath $stage) {
            foreach ($name in $files) {
                $partial = Join-Path $stage $name
                if (Test-Path -LiteralPath $partial) { Remove-Item -LiteralPath $partial }
            }
            [IO.Directory]::Delete($stage)
        }
    }
}
if ((Get-PackageHash $target) -ne $hash) {
    throw "Files in $target were modified. Move that folder aside before retrying."
}

$deadline = [DateTime]::UtcNow.AddSeconds(40)
$nextAttempt = [DateTime]::MinValue
while (-not (Test-PrimaryWallpaper $target)) {
    if ([DateTime]::UtcNow -ge $deadline) {
        throw "Activation unconfirmed. Check Lively's first-run dialogs and select the wallpaper. Files: $target"
    }
    if ([DateTime]::UtcNow -ge $nextAttempt) {
        Start-Process -FilePath $LivelyPath -ArgumentList ('setwp --file "' + $target + '"') -WindowStyle Hidden
        $nextAttempt = [DateTime]::UtcNow.AddSeconds(10)
    }
    Start-Sleep -Milliseconds 500
}
Write-Output "Verified active wallpaper on primary display: $target"
