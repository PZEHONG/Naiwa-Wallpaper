# Build with the framework compiler included in 64-bit Windows.
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$version = '1.0.3537.50'
$sha = '5EA526BBD728ADDA0DA4D31219267E96460494A427E4894C4E09D9F320F4B9AA'
$pkg = Join-Path $PSScriptRoot 'build\webview2.zip'
$out = Join-Path $PSScriptRoot 'dist\Naiwa-Wallpaper'
New-Item -ItemType Directory -Force -Path 'build', $out, "$out\wallpaper" | Out-Null
if (!(Test-Path $pkg) -or (Get-FileHash $pkg).Hash -ne $sha) {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -UseBasicParsing -Uri "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile $pkg
}
if ((Get-FileHash $pkg).Hash -ne $sha) { throw 'WebView2 SDK checksum mismatch' }
Expand-Archive -LiteralPath $pkg -DestinationPath build\sdk -Force
$core = 'Microsoft.Web.WebView2.Core.dll'
$forms = 'Microsoft.Web.WebView2.WinForms.dll'
Copy-Item "build\sdk\lib\net462\$core","build\sdk\lib\net462\$forms","build\sdk\build\native\x64\WebView2Loader.dll" $out
Copy-Item build\sdk\LICENSE.txt "$out\WebView2-LICENSE.txt"
Copy-Item build\sdk\NOTICE.txt "$out\WebView2-NOTICE.txt"
$compiler = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
& $compiler /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /win32icon:desktop\naiwa.ico "/out:$out\Naiwa.exe" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Web.Extensions.dll "/r:$out\$core" "/r:$out\$forms" desktop\Desktop.cs desktop\Naiwa.cs
if ($LASTEXITCODE) { throw 'C# compilation failed' }
foreach ($file in 'index.html','controls.js','flight.js','landscape.js','meadow.js','naiwa.js','wake.js','textures.js','model.js','belly.js','laugh.wav','LICENSE','NOTICE.md','LAUGH-LICENSE.txt') {
    Copy-Item -LiteralPath "wallpaper\$file" -Destination "$out\wallpaper"
}
Copy-Item LICENSE,desktop\README.txt $out
Compress-Archive -Path "$out\*" -DestinationPath 'dist\Naiwa-Wallpaper.zip' -Force
Get-FileHash 'dist\Naiwa-Wallpaper.zip'
