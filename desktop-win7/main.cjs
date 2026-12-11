// Electron 22 is intentionally pinned: Electron 23+ cannot run on Windows 7.
const { app, BrowserWindow, dialog, protocol, session, powerSaveBlocker } = require('electron');
const fs = require('fs');
const path = require('path');
const { assetPath, cameraAllowed } = require('./policy.cjs');
const portableRoot = process.env.ONESEND_PORTABLE_HOME ||
  (app.isPackaged ? path.dirname(process.execPath) : __dirname);
const dataRoot = path.join(portableRoot, 'OneSendData');
try {
  fs.mkdirSync(dataRoot, { recursive: true });
  fs.accessSync(dataRoot, fs.constants.W_OK);
} catch (error) {
  dialog.showErrorBox('OneSend', '请将便携程序放到有写入权限的位置。\n' + error.message);
  app.exit(1);
}
app.setPath('userData', dataRoot);
app.setPath('crashDumps', path.join(dataRoot, 'crashes'));
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-component-update');
if (process.argv.includes('--software-rendering')) app.disableHardwareAcceleration();
protocol.registerSchemesAsPrivileged([{ scheme: 'onesend', privileges: {
  standard: true, secure: true, supportFetchAPI: true, stream: true,
} }]);
let mainWindow;
function log(message) {
  fs.appendFileSync(path.join(dataRoot, 'startup.log'), new Date().toISOString() + ' ' + message + '\n');
}
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.focus(); }
  });
  app.whenReady().then(() => {
    log(`start Electron=${process.versions.electron} Chrome=${process.versions.chrome} arch=${process.arch}`);
    protocol.registerFileProtocol('onesend', (request, callback) => {
      const file = assetPath(request.url, path.join(__dirname, 'ui'));
      callback(file ? { path: file } : { error: -10 });
    });
    const ses = session.defaultSession;
    ses.setPermissionCheckHandler((wc, permission, origin, details) =>
      cameraAllowed(wc?.getURL(), permission, details));
    ses.setPermissionRequestHandler((wc, permission, callback, details) => {
      if (!cameraAllowed(wc?.getURL(), permission, details)) return callback(false);
      dialog.showMessageBox(mainWindow, {
        type: 'question', title: 'OneSend 摄像头',
        message: '允许使用摄像头接收二维码文件？',
        detail: '画面仅在本机处理，不使用麦克风。', buttons: ['允许', '取消'],
        defaultId: 0, cancelId: 1,
      }).then(result => callback(result.response === 0), () => callback(false));
    });
    // No remote content or network file transfer, even on an older Chromium.
    ses.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
      (_details, callback) => callback({ cancel: true }));
    ses.on('will-download', (_event, item) => {
      const safeName = path.basename(item.getFilename()).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
      item.setSaveDialogOptions({ title: '保存接收文件', defaultPath: path.join(portableRoot, safeName) });
      item.once('done', (_e, state) => {
        if (state !== 'completed') dialog.showMessageBox(mainWindow, {
          type: 'info', message: state === 'cancelled' ? '已取消保存，可再次点击保存。' : '保存失败，请重试。',
        });
      });
    });
    mainWindow = new BrowserWindow({
      width: 1180, height: 850, minWidth: 820, minHeight: 640,
      title: 'OneSend · Windows 7 便携版', autoHideMenuBar: true,
      icon: path.join(__dirname, 'ui', 'icon.png'),
      webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true,
        webSecurity: true, webviewTag: false, backgroundThrottling: false },
    });
    mainWindow.removeMenu();
    mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    mainWindow.webContents.on('will-navigate', (event, url) => {
      if (!url.startsWith('onesend://app/')) event.preventDefault();
    });
    mainWindow.webContents.on('render-process-gone', (_e, details) => log('renderer: ' + details.reason));
    mainWindow.webContents.on('did-fail-load', (_e, code, message) => log(`load: ${code} ${message}`));
    powerSaveBlocker.start('prevent-display-sleep');
    mainWindow.loadURL('onesend://app/');
  }).catch(error => { log(error.stack); dialog.showErrorBox('OneSend 启动失败', error.message); app.quit(); });
}
app.on('window-all-closed', () => app.quit());
