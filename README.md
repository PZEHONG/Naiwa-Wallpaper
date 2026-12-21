# 奶蛙 · 自由飞行 2.0

奶蛙在山谷里自由滑翔。按下快捷键，或带着鼠标快速向下一划，它就转身捧腹大笑，拖着星火落下，再展臂飞回去。平时不播放声音。

**[下载 Windows x64 便携版](https://github.com/PZEHONG/Naiwa-Wallpaper/releases/download/v2.0.0/Naiwa-Wallpaper.zip)**　·　[发布说明](https://github.com/PZEHONG/Naiwa-Wallpaper/releases/tag/v2.0.0)　·　[旧版 Lively 壁纸](https://github.com/PZEHONG/Naiwa-Wallpaper/releases/tag/v1.0.0)

![奶蛙从自由滑翔转向镜头，捧腹大笑后拖着星火飞回山谷](docs/interactive.webp)

## 开始飞行

1. 完整解压下载包，双击 **Naiwa.exe**。程序在 Windows 主屏的桌面图标下方运行，支持离线使用，不需要 Lively Wallpaper。
2. 在任务栏通知区域找到黄色奶蛙图标。双击图标可触发大笑，右键可切换模式、静音、暂停或退出。
3. 按 **Ctrl + Alt + F** 开启跟随，奶蛙会平滑地追向鼠标。想让它下坠，在主屏上用约 0.3 秒向下划过三分之一屏。再次按同一组合键回到自由飞行。

| 全局快捷键 | 功能 |
| --- | --- |
| Ctrl + Alt + F | 切换鼠标跟随和自由飞行 |
| Ctrl + Alt + D | 触发一次下坠大笑，约 5 秒后恢复飞行 |
| Ctrl + Alt + S | 切换静音，静音时仍会做动作 |
| Ctrl + Alt + P | 暂停或继续画面和声音 |

动作播放期间重复触发不会叠加笑声。跟随和静音偏好保存在 `%LOCALAPPDATA%\NaiwaWallpaper\settings.txt`。右键托盘图标退出后即可恢复原桌面，程序不会设置开机自启。

## 环境与排查

- 支持 Windows 10 / 11 x64，需要 WebGL 2 和 [Microsoft Edge WebView2 运行时](https://developer.microsoft.com/microsoft-edge/webview2/)。请保留解压后的 DLL 和 `wallpaper` 文件夹。
- 如果其他动态壁纸正在运行，建议先暂停，避免画面遮挡或重复占用显卡。托盘菜单会标出被占用的快捷键，仍可点菜单执行动作。
- 若无法挂载到桌面，程序会打开预览窗口。也可以运行 `Naiwa.exe --preview` 或用浏览器打开 `wallpaper/index.html`。在预览中按 F 跟随、空格或单击下坠、M 静音、P 暂停。浏览器可能需要先点击画面才允许发声。
- 如需 Agent 代为安装，可提供[安装指引](AGENTS.md)。原版 Lively 用户可以保留旧版，两版安装目录相互独立。

## 从源码构建和测试

在仓库根目录使用 Windows PowerShell。首次构建从 NuGet 下载并校验指定版本的 WebView2 SDK，使用系统 .NET Framework 编译器，不需要安装 Node.js 或 Visual Studio。

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\build.ps1
.\dist\Naiwa-Wallpaper\Naiwa.exe
```

便携包生成在 `dist\Naiwa-Wallpaper.zip`。也可以运行 `install.ps1` 构建并启动，或加 `-Check` 静音自检后退出。自检前先退出已运行的奶蛙，日志位于 `%LOCALAPPDATA%\NaiwaWallpaper\check.log`。

[桌面宿主](desktop/Naiwa.cs)处理托盘、快捷键和鼠标位置。[交互逻辑](wallpaper/controls.js)控制手势、笑声节拍和动作冷却。[飞行镜头](wallpaper/flight.js)、[奶蛙模型](wallpaper/naiwa.js)和[火星轨迹](wallpaper/wake.js)由 WebGL 2 实时绘制。调试时可打开 `wallpaper/index.html?frame=1.2&dive` 查看捧腹姿势。

可选测试使用 `node tests/controls.cjs`。另有 `node tests/browser.cjs` 检查离线渲染和交互，需要 Playwright 和 Chrome。

## 使用范围与鸣谢

**源码公开，仅供非商业使用。** 请保留署名、许可和素材说明。禁止出售、收费代装、付费打包或用于商业推广。具体范围见 [LICENSE](LICENSE) 和 [素材来源与既有许可](wallpaper/NOTICE.md)。

奶蛙模型来自 [gyz6666 的奶蛙曲面修整版](https://github.com/gyz6666/naiwa-static-model)，远景来自[《追风少年》](https://haowallpaper.com/homeViewLook/17497149466856832)。笑声截自 [yugh6（握石竹）的 Naiwa 桌宠](https://github.com/yugh6/Naiwa) 原视频音轨，随附[非商业许可](wallpaper/LAUGH-LICENSE.txt)。

## 请作者喝杯咖啡

如果你喜欢奶蛙飞过山谷的这一刻，欢迎请作者喝杯咖啡。支持完全自愿，下载和使用壁纸都免费。

<table>
  <tr>
    <th align="center">微信</th>
    <th align="center">支付宝</th>
  </tr>
  <tr>
    <td align="center"><img src="docs/wechat.png" width="240" alt="微信收款码"></td>
    <td align="center"><img src="docs/alipay.png" width="240" alt="支付宝收款码"></td>
  </tr>
</table>
