# 奶蛙 · 星火俯冲

奶蛙贴着草坡滑翔，跃起、翻转两圈，手脚划出橙金色的星火，再掠过山谷。整段飞行每 10 秒循环一次。镜头、地形和动作由 WebGL 2 实时绘制，循环时无需重启播放器。

![奶蛙掠过山谷，翻转俯冲后拖出星火](docs/flight.webp)

## 一句话让 Agent 安装

把下面这句话发给能操作你电脑的 AI Agent。

> 请按 https://github.com/PZEHONG/Naiwa-Wallpaper/blob/main/AGENTS.md 在我的 Windows 电脑上安装并启用奶蛙动态壁纸，缺少 Lively Wallpaper 时用 WinGet 安装，最后验证主屏已经生效。

安装脚本会将壁纸放进当前用户的 Lively 图库。安装完成后可以离线使用。想换回原来的壁纸，在 Lively 图库中选中它即可。

## 自己安装

1. 在 Windows 10 或 11 上安装并打开 [Lively Wallpaper](https://github.com/lively-community/lively/releases/latest)。
2. 下载 [Naiwa-Wallpaper.zip](https://github.com/PZEHONG/Naiwa-Wallpaper/releases/latest/download/Naiwa-Wallpaper.zip)，把整个 ZIP 拖进 Lively 窗口。
3. 在图库中选择 **奶蛙 · 星火俯冲 · 连续飞行**。

想先看效果，可以下载并解压[仓库源码](https://github.com/PZEHONG/Naiwa-Wallpaper/archive/refs/heads/main.zip)，用支持 WebGL 2 的浏览器打开 `wallpaper/index.html`。预览动图经过压缩，桌面版会根据窗口尺寸实时渲染，最高支持 3840 × 2160。

## 调整飞行效果

| 想调整的内容 | 对应文件 |
| --- | --- |
| 升高、俯冲、转体的节奏与跟拍视角 | [flight.js](wallpaper/flight.js) 中的 `viewAt` |
| 山脊、河谷、光照与草木分布 | [landscape.js](wallpaper/landscape.js) 和 [meadow.js](wallpaper/meadow.js) |
| 奶蛙的展臂、蹬腿和投影 | [naiwa.js](wallpaper/naiwa.js) |
| 四肢的火星轨迹和草坡的运动模糊 | [wake.js](wallpaper/wake.js) |

调试时在浏览器地址末尾加上 `?frame=6.3`，可以定格在俯冲中段。修改动作时，同步检查 `wake.js` 中的 `jointOnScreen`，让星火跟住手脚。

## 使用范围与鸣谢

**源码公开，禁止商用。** 欢迎个人使用、学习和非商业改编。请保留署名、许可及素材说明。禁止出售壁纸、收费代装、付费打包分发或用于商业推广。具体范围见 [LICENSE](LICENSE) 和 [素材与既有代码说明](wallpaper/NOTICE.md)。

奶蛙的滑翔姿势改自 [gyz6666 的奶蛙曲面修整版](https://github.com/gyz6666/naiwa-static-model)，远景来自[《追风少年》](https://haowallpaper.com/homeViewLook/17497149466856832)。感谢 [Lively Wallpaper](https://github.com/lively-community/lively) 提供桌面运行环境。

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
