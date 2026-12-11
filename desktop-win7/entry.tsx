import React from 'react';
import { createRoot } from 'react-dom/client';
import { WebTransfer, webTransferCopy } from '../website/app/web-transfer';
import './portable.css';
declare const RELEASE_LABEL: string;
const role = location.pathname === '/receive' ? 'receive' : 'send';
createRoot(document.getElementById('root')!).render(
  <main className="page-shell portable-shell">
    <header className="portable-header"><img src="/icon.png" width="40" height="40" alt="" />
      <div><strong>OneSend · 扫传</strong><div className="portable-meta">{RELEASE_LABEL} · Windows 7 便携版</div></div>
    </header>
    <WebTransfer initialRole={role} copy={{ ...webTransferCopy,
      eyebrow: 'WINDOWS 7 PORTABLE', title: '屏幕与摄像头之间传文件',
      lead: '文件仅在本机处理。接收完成后，请点击保存并选择位置。',
      openInBrowser: '另存为', localNote: '离线二维码传输 · 单文件最大 64 MB',
      browserOnly: '便携版',
    }} />
    <footer className="portable-footer">可靠 / 标准 / Turbo QR · Turbo 为实验模式。摄像头识别速度取决于设备。<br />
      基于 MakerJackie / 01MVP 的 OneSend（MIT）。本兼容版不提供自动更新；不含 CIMBAR、原生分享及传输历史。</footer>
  </main>
);
