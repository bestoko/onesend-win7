import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
const {assetPath, cameraAllowed} = createRequire(import.meta.url)('../policy.cjs');
test('asset handler permits app files and rejects remote origins and traversal', () => {
  const root = path.resolve('build/ui');
  assert.equal(assetPath('onesend://app/', root), path.join(root, 'index.html'));
  assert.equal(assetPath('onesend://app/receive?mode=fast', root), path.join(root, 'index.html'));
  assert.equal(assetPath('onesend://app/app.js', root), path.join(root, 'app.js'));
  for (const url of ['https://app/app.js', 'onesend://evil/app.js', 'onesend://app:99/',
    'onesend://app/%2e%2e%2fsecret', 'onesend://app/%5c..%5csecret', 'onesend://app/C:/secret', 'onesend://app/%00']) {
    assert.equal(assetPath(url, root), null, url);
  }
});
test('permissions allow local video only', () => {
  assert.equal(cameraAllowed('onesend://app/', 'media', {mediaTypes: ['video']}), true);
  assert.equal(cameraAllowed('onesend://app/', 'media', {mediaType: 'video'}), true);
  for (const details of [{mediaTypes: ['audio']}, {mediaTypes: ['video', 'audio']}, {}, {mediaType: 'unknown'}]) {
    assert.equal(cameraAllowed('onesend://app/', 'media', details), false);
  }
  assert.equal(cameraAllowed('https://evil/', 'media', {mediaTypes: ['video']}), false);
  assert.equal(cameraAllowed('onesend://app/', 'geolocation', {mediaTypes: ['video']}), false);
});
