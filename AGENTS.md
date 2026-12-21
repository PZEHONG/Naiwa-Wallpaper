# 安装奶蛙 2.0

仅在用户要求安装或启用时，使用独立应用。无需安装 Lively Wallpaper，也不要更改其他壁纸软件的设置。

1. 目标环境为 Windows 10 或 11 x64，需有 Microsoft Edge WebView2 运行时和 WebGL 2。下载 [v2.0.0 便携包](https://github.com/PZEHONG/Naiwa-Wallpaper/releases/download/v2.0.0/Naiwa-Wallpaper.zip)，完整解压到当前用户的独立目录。保留 DLL、wallpaper 子目录和许可文件。若从源码构建，阅读并运行 [build.ps1](build.ps1)，产物在 `dist\Naiwa-Wallpaper`。
2. 若程序已运行，先检查托盘和主屏，避免重复启动。首次验证可以执行 `Naiwa.exe --check`。它会短暂挂到主屏，静音测试渲染和声音进度，随后退出。确认退出码为 0 且 `%LOCALAPPDATA%\NaiwaWallpaper\check.log` 最后一行为 PASS。
3. 要启用壁纸，正常启动 `Naiwa.exe`，检查托盘图标和主屏实际画面。若只出现预览窗口，说明没有成功挂到桌面，向用户说明实际状态。快捷键、退出方法、依赖与故障排查见 [README.md](README.md)。

壁纸免费，无需支付。
