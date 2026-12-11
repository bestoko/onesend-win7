import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
process.chdir(path.dirname(fileURLToPath(import.meta.url)));
// Bundle the unchanged upstream protocol tests so their bare dependencies
// resolve from this standalone package, without installing the whole website.
await build({entryPoints: ['../website/tests/web-transfer-protocol.test.mjs'],
  bundle: true, platform: 'node', format: 'esm', outfile: '.cache/tests/upstream.test.mjs',
  nodePaths: [path.resolve('node_modules')],
  banner: {js: 'import { createRequire as __cr } from "node:module"; const require = __cr(import.meta.url);'},
});
execFileSync(process.execPath, ['--test', 'tests/policy.test.mjs',
  '.cache/tests/upstream.test.mjs', '../website/tests/flutter-protocol-interop.test.mjs'], {stdio: 'inherit'});
