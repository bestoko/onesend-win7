const path = require('path');
function assetPath(value, root) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'onesend:' || url.hostname !== 'app' || url.port || url.username || url.password) return null;
    let name = decodeURIComponent(url.pathname);
    if (name === '/' || name === '/send' || name === '/receive') name = '/index.html';
    if (name.includes('\\') || name.includes('\0') || name.includes(':')) return null;
    const result = path.resolve(root, '.' + name);
    const relative = path.relative(root, result);
    return relative && !relative.startsWith('..') && !path.isAbsolute(relative) ? result : null;
  } catch { return null; }
}
function cameraAllowed(url, permission, details) {
  try {
    const origin = new URL(url);
    if (origin.protocol !== 'onesend:' || origin.host !== 'app') return false;
    const kinds = details?.mediaTypes ?? (details?.mediaType ? [details.mediaType] : []);
    return permission === 'media' && kinds.length > 0 && kinds.every(kind => kind === 'video');
  } catch { return false; }
}
module.exports = { assetPath, cameraAllowed };
