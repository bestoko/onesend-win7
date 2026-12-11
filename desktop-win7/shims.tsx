import React from 'react';
export function Brand() { return <strong>OneSend</strong>; }
export function CimbarTransfer() { return <p>此兼容版仅提供二维码传输。</p>; }
export default function Link({children, href, ...props}: any) { return <a href={href} {...props}>{children}</a>; }
