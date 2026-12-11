import { downloadArtifact } from '@electron/get';
import { createPackageWithOptions } from '@electron/asar';
import { mkdir, rename, rm, copyFile, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));
process.chdir(root);
const arch = process.argv[2] || 'x64';
if (!['x64', 'ia32'].includes(arch)) throw new Error('Use x64 or ia32');
const version = '22.3.27';
const info = JSON.parse(await readFile('build/build-info.json', 'utf8'));
const name = `OneSend-${info.version}-${info.releaseTime}-Win7-${arch}-portable`;
const dest = path.join(root, 'release', name);
await mkdir(path.dirname(dest), {recursive: true});
await mkdir(dest);
// @electron/get verifies the publisher SHASUMS256.txt before returning.
const zip = await downloadArtifact({version, artifactName: 'electron', platform: 'win32', arch,
  cacheRoot: path.join(root, '.cache')});
execFileSync('pwsh.exe', ['-NoProfile', '-Command',
  `Expand-Archive -LiteralPath '${zip.replaceAll("'", "''")}' -DestinationPath '${dest.replaceAll("'", "''")}' -Force`], {stdio: 'inherit'});
await rename(path.join(dest, 'electron.exe'), path.join(dest, 'OneSend.exe'));
await rm(path.join(dest, 'resources', 'default_app.asar'), {force: true});
await createPackageWithOptions(path.join(root, 'build'), path.join(dest, 'resources', 'app.asar'), {
  globOptions: {ignore: '**/tests/**'},
});
const readme = await readFile('README.txt', 'utf8');
await writeFile(path.join(dest, '使用说明.txt'),
  readme.replace(/^版本：.*$/m, `版本：${info.version}（${info.releaseTime}）`));
await copyFile('build/build-info.json', path.join(dest, 'build-info.json'));
await writeFile(path.join(dest, '软件渲染启动.cmd'), '@echo off\r\ncd /d "%~dp0"\r\nstart "" "%~dp0OneSend.exe" --software-rendering\r\n');
const archive = path.join(root, 'release', `${name}.zip`);
// Literal arguments avoid shell interpretation of workspace paths.
execFileSync('pwsh.exe', ['-NoProfile', '-Command',
  `$items = (Get-ChildItem -LiteralPath '${dest.replaceAll("'", "''")}' -Force | Where-Object Name -ne 'OneSendData').FullName; Compress-Archive -LiteralPath $items -DestinationPath '${archive.replaceAll("'", "''")}' -Force`], {stdio: 'inherit'});
const hash = createHash('sha256').update(await readFile(archive)).digest('hex');
await writeFile(archive + '.sha256', `${hash}  ${name}.zip\n`);
console.log(JSON.stringify({archive, sha256: hash, ...info}));
