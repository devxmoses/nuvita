'use client';

import { createPortal } from 'react-dom';
import { useMounted } from '@/lib/hooks';

// Renders children at the end of <body>. Drawers and full-screen overlays need
// this when they are declared inside the sticky header: the header's
// backdrop-filter makes it the containing block for position:fixed children, so
// without a portal a "full-height" drawer is laid out inside the header's box.
export function Portal({ children }: { children: React.ReactNode }) {
    const mounted = useMounted();
    return mounted ? createPortal(children, document.body) : null;
}
