import { build } from 'esbuild';
import { mkdir, readFile, writeFile, copyFile, cp } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));
process.chdir(root);
const releaseTime = process.env.ONESEND_RELEASE_PUBLISHED_AT || '202610161012';
if (!/^\d{12}$/.test(releaseTime)) throw new Error('Invalid release timestamp');
const out = path.join(root, 'build');
await mkdir(path.join(out, 'ui'), {recursive: true});
const exactReplace = (text, from, to) => {
  if (!text.includes(from)) throw new Error('Upstream source changed: ' + from.slice(0, 90));
  return text.replace(from, to);
};
await build({
  absWorkingDir: root, entryPoints: ['entry.tsx'], bundle: true, outfile: 'build/ui/app.js',
  platform: 'browser', target: 'chrome108', jsx: 'automatic', minify: true,
  // Use the portable lockfile even when the website has its own node_modules.
  // A second React instance would leave the packaged app unable to render.
  alias: Object.fromEntries(['react', 'react-dom', 'qrcode', '@zxing/library'].map(
    pkg => [pkg, path.join(root, 'node_modules', pkg)]
  )),
  define: { 'process.env.NODE_ENV': '"production"', RELEASE_LABEL: JSON.stringify(`1.5.4（${releaseTime}）`) },
  plugins: [{name: 'portable-adapter', setup(b) {
    b.onResolve({filter: /^(next\/link|\.\/brand|\.\/cimbar\/cimbar-client)$/}, () => ({path: path.join(root, 'shims.tsx')}));
    b.onLoad({filter: /web-transfer\.tsx$/}, async args => {
      let text = await readFile(args.path, 'utf8');
      text = exactReplace(text, 'window.location.origin,', '"https://onesend.01mvp.com",');
      text = exactReplace(text, 'function handleModeChange(nextMode: TransferModeChoice) {',
        'function handleModeChange(nextMode: TransferModeChoice) { if (nextMode === "cimbar") return;');
      text = exactReplace(text, 'const launchMode = launch.mode as TransferModeChoice;',
        'const launchMode = (launch.mode === "cimbar" ? "fast" : launch.mode) as TransferModeChoice;');
      text = exactReplace(text, 'onClick={() => openReceivedInNewTab(receivedFile)}', 'onClick={() => triggerDownload(receivedFile)}');
      text = exactReplace(text, '<iframe title={receivedFile.name} src={previewUrl} />',
        '<iframe sandbox="" title={receivedFile.name} src={previewUrl} />');
      // The phone handoff QR points to the public web receiver. This offline app
      // cannot open that site itself; hide the corresponding local link.
      text = exactReplace(text, '{receiverLaunchUrl && (', '{false && receiverLaunchUrl && (');
      return {contents: text, loader: 'tsx', resolveDir: path.dirname(args.path)};
    });
  }}],
});
let css = await readFile('../website/app/globals.css', 'utf8');
css = css.replace('@import "tailwindcss";', '');
// color-mix is newer than Chromium 108. These rules are decorative hero styles.
css = css.replaceAll('color-mix(in srgb, var(--line) 80%, transparent)', '#d9ded3')
  .replaceAll('color-mix(in srgb, var(--lime) 12%, var(--paper))', '#f7f9e4')
  .replaceAll('color-mix(in srgb, white 55%, transparent)', '#ffffff')
  .replaceAll('color-mix(in srgb, var(--ink) 7%, transparent)', '#e4e5dd');
await writeFile('build/ui/app.css', css + '\n' + await readFile('portable.css', 'utf8'));
for (const file of ['main.cjs', 'policy.cjs']) await copyFile(file, `build/${file}`);
await copyFile('index.html', 'build/ui/index.html');
await copyFile('../assets/brand/onesend-icon-1024.png', 'build/ui/icon.png');
await copyFile('../assets/demo/onesend-optical-test.mp4', 'build/ui/onesend-optical-test.mp4');
await cp('../licenses', 'build/licenses', {recursive: true});
await copyFile('../LICENSE', 'build/LICENSE');
await copyFile('../THIRD_PARTY_NOTICES.md', 'build/THIRD_PARTY_NOTICES.md');
await mkdir('build/licenses/web-runtime', {recursive: true});
for (const [pkg, file] of [['react', 'LICENSE'], ['react-dom', 'LICENSE'], ['scheduler', 'LICENSE'],
  ['qrcode', 'license'], ['dijkstrajs', 'LICENSE.md'], ['@zxing/library', 'LICENSE'], ['@zxing/text-encoding', 'LICENSE.md']]) {
  await copyFile(`node_modules/${pkg}/${file}`, `build/licenses/web-runtime/${pkg.replaceAll('/', '-')}.txt`);
}
await writeFile('build/package.json', JSON.stringify({name: 'onesend-win7-portable', version: '1.5.4', main: 'main.cjs'}));
await writeFile('build/build-info.json', JSON.stringify({version: '1.5.4', releaseTime, electron: '22.3.27', target: 'Windows 7 SP1', upstream: '39e95ce59df2f2dc38d2556dd4239cec6a0ca35f'}, null, 2));
console.log(`Built 1.5.4（${releaseTime}） for Chromium 108`);
