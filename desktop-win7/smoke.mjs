// Runs the actual packaged Electron 22 app with a synthetic QR webcam.
import { _electron } from 'playwright-core';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import path from 'node:path';
import QRCode from 'qrcode';
import { OpticalSender, encodeTransferFile } from '../website/app/web-transfer-protocol.mjs';
const arch = process.argv[2] || 'x64';
const executable = process.argv[3];
const patterned = process.argv.includes('--pattern-camera');
const timerCamera = process.argv.includes('--timer-camera');
const output = path.resolve(`.cache/smoke-${arch}-${timerCamera ? 'timer' : 'video'}${patterned ? '-pattern' : ''}`);
await mkdir(output, {recursive: true});
const payload = Buffer.from(patterned
  ? 'OneSend Win7 portable synthetic camera test 1796940000131\n中文文件互通\n'.repeat(42)
  : Array.from({length: 48}, (_, index) =>
  createHash('sha256').update(`OneSend Win7 test frame ${index}`).digest('hex')
).join('\n') + '\n中文文件互通\n', 'utf8');
const sender = new OpticalSender(encodeTransferFile({name: 'camera-test.txt', mimeType: 'text/plain', bytes: payload}), 'reliable', 0x11223344);
const width = 1280, height = 720, scale = 6;
const videoFrames = [Buffer.from(`YUV4MPEG2 W${width} H${height} F10:1 Ip A1:1 C420jpeg\n`)];
for (let i = 0; i < Math.ceil(sender.blockCount * 2 / 4) * 5; i++) {
  const frame = sender.nextFrame().bytes;
  const qr = QRCode.create([{data: new Uint8ClampedArray(frame), mode: 'byte'}], {errorCorrectionLevel: 'M', maskPattern: frame.at(-4) & 7});
  const yuv = Buffer.alloc(width * height * 3 / 2, 128);
  yuv.fill(255, 0, width * height);
  const left = Math.floor((width - qr.modules.size * scale) / 2);
  const top = Math.floor((height - qr.modules.size * scale) / 2);
  for (let y = 0; y < qr.modules.size; y++) {
    for (let x = 0; x < qr.modules.size; x++) {
      if (!qr.modules.get(y, x)) continue;
      for (let dy = 0; dy < scale; dy++) {
        const offset = (top + y * scale + dy) * width + left + x * scale;
        yuv.fill(0, offset, offset + scale);
      }
    }
  }
  // Give the test a stable window to interrupt reception after the first block.
  const repeats = i === 0 ? 12 : 2;
  for (let repeat = 0; repeat < repeats; repeat++) {
    videoFrames.push(Buffer.from('FRAME\n'), yuv);
  }
}
const video = path.join(output, 'camera.y4m');
await writeFile(video, Buffer.concat(videoFrames));
const app = await _electron.launch({
  executablePath: path.resolve(executable || `release/OneSend-1.5.4-Win7-${arch}-portable/OneSend.exe`),
  args: ['--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${video}`, '--software-rendering'],
  timeout: 30000,
});
try {
  const page = await app.firstWindow();
  const errors = [];
  const consoleMessages = [];
  page.on('console', m => consoleMessages.push(m.type() + ': ' + m.text()));
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.getByRole('heading', {name:'屏幕与摄像头之间传文件'}).waitFor();
  } catch (error) {
    console.error('Packaged renderer did not start', errors, consoleMessages);
    throw error;
  }
  assert.match(await page.locator('.portable-meta').innerText(),
    /^\d+\.\d+\.\d+（\d{12}） · Windows 7 便携版$/);
  const capabilities = await page.evaluate(() => ({secure: isSecureContext, camera: !!navigator.mediaDevices?.getUserMedia,
    decompression: typeof DecompressionStream, node: typeof (window).require, chrome: navigator.userAgent}));
  assert.equal(capabilities.secure, true);
  assert.equal(capabilities.camera, true);
  assert.equal(capabilities.decompression, 'function');
  assert.equal(capabilities.node, 'undefined');
  await page.getByRole('button', {name: '测试视频', exact: true}).click();
  await page.getByRole('button', {name: '开始发送', exact: true}).click();
  await page.getByRole('button', {name: '暂停', exact: true}).waitFor();
  const geometry = await page.locator('.web-code-canvas').first().evaluate(canvas => {
    const c = canvas.getBoundingClientRect(), p = canvas.parentElement.getBoundingClientRect();
    return {width: c.width, height: c.height, parentWidth: p.width, parentHeight: p.height};
  });
  assert.equal(geometry.width, geometry.height, 'QR must remain square');
  assert.ok(geometry.width <= geometry.parentWidth && geometry.height <= geometry.parentHeight, 'QR must not be cropped');
  await page.screenshot({path: path.join(output, 'sender.png'), fullPage: true});
  await page.getByRole('button', {name: '暂停', exact: true}).click();
  await page.getByRole('button', {name: '继续', exact: true}).click();
  await page.getByRole('button', {name: '结束', exact: true}).click();
  await page.getByRole('tab', {name: '接收', exact: true}).click();
  if (timerCamera) {
    await page.evaluate(() => {
      Object.defineProperty(HTMLVideoElement.prototype, 'requestVideoFrameCallback', {value: undefined});
    });
  }
  const saved = path.join(output, 'saved-camera-test.txt');
  await app.evaluate(({dialog, session}, dest) => {
    dialog.showMessageBox = async () => ({response: 0, checkboxChecked: false});
    session.defaultSession.on('will-download', (_event, item) => item.setSavePath(dest));
  }, saved);
  await page.getByRole('button', {name: '开启摄像头', exact: true}).click();
  try {
    if (!patterned) {
      await page.getByText('接收中 · 20% · 帧 1', {exact: true}).waitFor();
      if (timerCamera) {
        await page.getByRole('button', {name: '暂停', exact: true}).click();
      } else {
        await page.locator('.web-camera-stage video').evaluate(video => {
          video.srcObject.getVideoTracks()[0].dispatchEvent(new Event('ended'));
        });
        await page.getByText(/摄像头已断开/).waitFor();
      }
      assert.equal(await page.locator('.web-transfer-stats').last().getByText('20%', {exact: true}).count(), 1);
      await page.getByRole('button', {name: '继续', exact: true}).click();
    }
    await page.getByText('camera-test.txt', {exact: true}).first().waitFor({timeout: 30000});
  } catch (error) {
    await page.screenshot({path: path.join(output, 'failure.png'), fullPage: true});
    console.log(await page.locator('body').innerText());
    console.log(consoleMessages);
    throw error;
  }
  await page.screenshot({path: path.join(output, 'receiver.png'), fullPage: true});
  await page.getByRole('button', {name: '保存', exact: true}).click();
  for (let attempt = 0; attempt < 50; attempt++) {
    try { if ((await readFile(saved)).equals(payload)) break; } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.deepEqual(await readFile(saved), payload);
  assert.deepEqual(errors, []);
  await writeFile(path.join(output, 'result.json'), JSON.stringify({arch, capabilities, errors,
    sender: 'sample, send, pause, resume, stop passed',
    receiver: patterned ? 'repetitive payload CRC verified and saved bytes match'
      : 'partial progress preserved after interruption, CRC verified and saved bytes match'}, null, 2));
  console.log('PASS packaged app smoke test: ' + arch);
} finally { await app.close(); }
