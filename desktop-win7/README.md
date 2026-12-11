# OneSend Windows 7 便携兼容版

上游基线为 `39e95ce59df2f2dc38d2556dd4239cec6a0ca35f`，便携版在此基础上优化了二维码发送和摄像头接收。
应用页脚和包内使用说明显示版本及 Asia/Shanghai 构建时间。

本目录使用 Electron 22.3.27（Chromium 108），打包本仓库的
`website/app/web-transfer.tsx` 和 `web-transfer-protocol.mjs`，构建目标为 Chromium 108。
没有安装器、WebView2、远程网站运行依赖或自动更新。

## 使用

在仓库首页下载系统位数对应的单文件 EXE，放到可写目录后双击运行。首次启动会把运行组件解包到 `%LOCALAPPDATA%\OneSend\runtime`，以后启动可复用缓存。`OneSendData/` 位于下载的 EXE 旁边。黑屏时可在命令行给 EXE 加上 `--software-rendering`。应用退出后可删除运行缓存，下一次启动会重新解包。

使用本地构建的 ZIP 时，解压全部内容到可写目录，运行其中的 `OneSend.exe`。
黑屏时先退出，使用 `软件渲染启动.cmd`。
缓存和日志保存在 `OneSendData/`，压缩包不包含测试生成的缓存。
接收完成后需要点击“保存”并确认路径；取消或失败可以重试。

支持可靠、标准、Turbo QR，最大单文件 64 MB。没有移植 CIMBAR、原生分享、
传输历史和多语言设置。Turbo 保留上游实验性边界。
“让对方打开接收页”的二维码使用官网地址，因此手机打开网页时需要联网；
手机也可以直接使用 OneSend App 接收。桌面端自身阻止外部网络请求。

## 构建

在现代 Windows 构建机上使用 Node.js 24+、npm 和 PowerShell 7 (`pwsh.exe`)。
Windows 7 仅运行产物，无需安装这些构建工具。本次实际使用 Node 26.11.1。

```powershell
cd desktop-win7
npm ci
npm test
$env:ONESEND_RELEASE_PUBLISHED_AT = [TimeZoneInfo]::ConvertTimeBySystemTimeZoneId(
  [DateTimeOffset]::UtcNow, 'China Standard Time').ToString('yyyyMMddHHmm')
npm run build
npm run package -- x64
npm run package -- ia32
$stamp = $env:ONESEND_RELEASE_PUBLISHED_AT
node smoke.mjs x64 "release/OneSend-1.5.4-$stamp-Win7-x64-portable/OneSend.exe"
node smoke.mjs ia32 "release/OneSend-1.5.4-$stamp-Win7-ia32-portable/OneSend.exe" --timer-camera
```

Electron 下载由 `@electron/get` 校验官方 SHA256 清单。若需要代理，使用
`ELECTRON_GET_USE_PROXY=1` 和 `GLOBAL_AGENT_HTTP_PROXY` 环境变量。
便携包文件名包含构建时间，并生成 `.sha256` 文件。应用数据不会装入 ZIP。

单文件 EXE 使用 Go 1.20.14 构建启动器。完成上面的 ZIP 打包后运行
`node single-package.mjs x64 <Go 1.20.14 的 go.exe 路径>` 和
`node single-package.mjs ia32 <Go 1.20.14 的 go.exe 路径>`。

构建器对上游界面做少量适配：禁用 CIMBAR，手机接收引导使用官网地址，
保留本地预览并以沙箱隔离 HTML 文件，另存功能调用本地保存对话框。
转换锚点缺失时构建直接失败，避免上游改变后静默生成错误版本。
Electron 禁用 Node 集成，启用上下文隔离和渲染沙箱，仅授权本地页面的视频权限。

## 已验证与待验证

12 项单元及协议测试通过，覆盖三种二维码模式、CRC、原始字节提取、
发送预览、Flutter 夹具读取、资源路径边界和摄像头权限。
两种架构均在 Windows 11 上运行实际打包程序，验证了发送、暂停、继续、结束，
并通过模拟摄像头读取多帧二维码、校验、保存及逐字节比对。x64 使用视频帧回调，
ia32 测试强制使用定时器回退。另测模拟相机断开和手动暂停后保留接收进度。
两种架构也通过了重复文本的二维码接收回归测试。重跑时给冒烟测试加上
`--pattern-camera`，核对接收停滞后切换采样尺寸和方向能否收齐。
检查了二维码方形尺寸及容器完整显示，截图和结果位于 `.cache/smoke-*/`。

尚未验证 Windows 7 SP1 真机启动、真实摄像头驱动、显卡兼容、实体手机双向
传输，以及 64 MB 长时间传输。模拟测试不代表这些现场验收已经完成。
首次使用请先测试小文件及内置样片。详细操作见 [README.txt](README.txt)。

Electron 22 已停止维护，其 Windows 7 支持范围见
[官方说明](https://www.electronjs.org/blog/windows-7-to-8-1-deprecation-notice)。
此程序只能用作本地二维码传输工具，不应用作通用浏览器。
