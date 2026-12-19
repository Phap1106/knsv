'use client';

import React, { Suspense, useEffect } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';

function ShortResetRedirectInner() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const code = String(params?.code || '').trim();
  const autoCopy = searchParams.get('copy') === '1';

  useEffect(() => {
    if (!code) {
      router.replace('/reset-password');
      return;
    }
    const qs = new URLSearchParams({ token: code });
    if (autoCopy) qs.set('copy', '1');
    router.replace(`/reset-password?${qs.toString()}`);
  }, [autoCopy, code, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] text-xs text-[#5C5952]">
      <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#141413]" />
      <span>Đang mở liên kết đặt lại mật khẩu rút gọn...</span>
    </div>
  );
}

export default function ShortResetRedirectPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF9F6]" />}>
      <ShortResetRedirectInner />
    </Suspense>
  );
}
