import { execFileSync } from 'node:child_process';
import { constants } from 'node:fs';
import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const arch = process.argv[2];
const go = process.argv[3] || 'go';
const goArch = { x64: 'amd64', ia32: '386' }[arch];
if (!goArch) throw new Error('Usage: node single-package.mjs <x64|ia32> [Go 1.20.14 executable]');

const env = { ...process.env, GOOS: 'windows', GOARCH: goArch, CGO_ENABLED: '0' };
const version = execFileSync(go, ['version'], { env, encoding: 'utf8' });
if (!/^go version go1\.20\.14\s/.test(version)) {
  throw new Error('Go 1.20.14 is required to build the Windows 7 launcher');
}
const info = JSON.parse(await readFile(path.join(root, 'build', 'build-info.json'), 'utf8'));
const release = path.join(root, 'release');
const name = `OneSend-${info.version}-${info.releaseTime}-Win7-${arch}-portable`;
const bundle = path.join(release, name + '.zip');
const executable = path.join(release, name + '.exe');
const hash = async file => createHash('sha256').update(await readFile(file)).digest('hex');
const staging = await mkdtemp(path.join(tmpdir(), 'onesend-single-'));
try {
  const code = path.join(staging, 'main.go');
  await copyFile(path.join(root, 'launcher', 'main.go'), code);
  const payload = path.join(staging, 'payload.zip');
  await copyFile(bundle, payload);
  const output = path.join(staging, 'OneSend.exe');
  const payloadHash = await hash(payload);
  execFileSync(go, ['build', '-trimpath', '-buildvcs=false',
    '-ldflags', `-s -w -H=windowsgui -X main.payloadSHA256=${payloadHash}`,
    '-o', output, code], { env, cwd: staging, stdio: 'inherit' });
  await copyFile(output, executable, constants.COPYFILE_EXCL);
  await writeFile(executable + '.sha256', `${await hash(output)}  ${path.basename(executable)}\n`, { flag: 'wx' });
  console.log(executable);
} finally {
  await rm(staging, { recursive: true, force: true });
}
