# 安装奶蛙动态壁纸

当用户要求安装或启用奶蛙壁纸时，使用 Windows 当前用户的 Lively Wallpaper，在主屏幕启用实时 WebGL 版本。

1. 已有完整仓库时，直接进入含有 `install.ps1` 和 `wallpaper` 的目录。只有本页面链接时，在新的临时目录里执行下方命令。没有 Git 时可下载[源码 ZIP](https://github.com/PZEHONG/Naiwa-Wallpaper/archive/refs/heads/main.zip)，解压后进入 `Naiwa-Wallpaper-main`。

   ```powershell
   git clone --depth 1 https://github.com/PZEHONG/Naiwa-Wallpaper.git
   Set-Location -LiteralPath .\Naiwa-Wallpaper
   ```

2. 阅读本地 [install.ps1](install.ps1)，用 Windows PowerShell 运行。若用户已同意在缺少 Lively 时安装它，保留下方的 `-InstallLively`。该选项只在找不到 Lively 时调用 WinGet 安装 `rocksdanister.LivelyWallpaper`。如果 Lively 装在自定义路径，可用 `-LivelyPath` 指定本机的 `Lively.exe`。

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1 -InstallLively
   ```

3. 脚本会校验文件、安装到 Lively 配置的图库、调用 `setwp` 并检查 `WallpaperLayout.json`。确认退出码为 0 且输出 `Verified active wallpaper`，再向用户报告结果和安装目录。重复安装同一版会复用已验证的文件。
4. 初次启动若出现引导窗口，完成 Lively 引导后重试。若为微软商店版、系统限制脚本运行或命令行不可用，下载 [Lively 壁纸包](https://github.com/PZEHONG/Naiwa-Wallpaper/releases/latest/download/Naiwa-Wallpaper.zip)，用 Lively 的“添加壁纸”打开该 ZIP，选择“奶蛙 · 星火俯冲 · 连续飞行”，核实主屏的活动壁纸。无法验证时说明实际状态。

壁纸免费，安装不涉及支付。
