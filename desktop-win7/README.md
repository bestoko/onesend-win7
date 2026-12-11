# OneSend Windows 7 便携兼容版

基于上游提交 `39e95ce59df2f2dc38d2556dd4239cec6a0ca35f`。
版本 `1.5.4（202610161012）`，时间为 Asia/Shanghai。

当前 Flutter 桌面栈不能直接提供 Windows 7 支持。本目录使用 Electron
22.3.27（Chromium 108），直接打包上游 `website/app/web-transfer.tsx` 和
`web-transfer-protocol.mjs`，构建目标为 Chromium 108。上游 Flutter 源码未修改。
没有安装器、WebView2、远程网站运行依赖或自动更新。

## 使用

`release/` 中提供 x64 和 ia32 两种 ZIP，分别约 96 MB、90 MB。
解压全部内容到可写目录，运行 `OneSend.exe`。不要单独复制 exe。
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
npm run build
npm run package -- x64
npm run package -- ia32
node smoke.mjs x64
node smoke.mjs ia32
```

Electron 下载由 `@electron/get` 校验官方 SHA256 清单。若需要代理，使用
`ELECTRON_GET_USE_PROXY=1` 和 `GLOBAL_AGENT_HTTP_PROXY` 环境变量。
便携包同时生成 `.sha256` 文件。应用数据不会装入 ZIP。

构建器对上游界面做少量适配：禁用 CIMBAR，手机接收引导使用官网地址，
保留本地预览并以沙箱隔离 HTML 文件，另存功能调用本地保存对话框。
转换锚点缺失时构建直接失败，避免上游改变后静默生成错误版本。
Electron 禁用 Node 集成，启用上下文隔离和渲染沙箱，仅授权本地页面的视频权限。

## 已验证与待验证

11 项单元及协议测试通过：三种二维码模式、CRC、原始字节提取、
Flutter 夹具读取、资源路径边界和摄像头权限。
两种架构均在 Windows 11 上运行实际打包程序，验证了发送、暂停、继续、结束，
并通过模拟摄像头读取二维码、完整性校验、保存以及逐字节比对。
检查了二维码方形尺寸及容器完整显示，截图和结果位于 `.cache/smoke-*/`。

尚未验证 Windows 7 SP1 真机启动、真实摄像头驱动、显卡兼容、实体手机双向
传输，以及 64 MB 长时间传输。模拟测试不代表这些现场验收已经完成。
首次使用请先测试小文件及内置样片。详细操作见 [README.txt](README.txt)。

Electron 22 已停止维护，其 Windows 7 支持范围见
[官方说明](https://www.electronjs.org/blog/windows-7-to-8-1-deprecation-notice)。
此程序只能用作本地二维码传输工具，不应用作通用浏览器。
