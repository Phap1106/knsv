'use client';

import { useEffect } from 'react';
import { resolveInitialTheme } from '@/lib/theme.util';

/** Đồng bộ class `dark` trên thẻ html ngay khi mở bất kỳ trang nào theo cấu hình hệ thống. */
export default function SystemThemeBoot() {
  useEffect(() => {
    const mode = resolveInitialTheme();
    document.documentElement.classList.toggle('dark', mode === 'dark');
  }, []);

  return null;
}
