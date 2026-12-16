'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import PublicHeader from '@/components/layout/PublicHeader';
import { apiFetch } from '@/lib/http';

export default function LegacySlugResolverPage() {
  const params = useParams();
  const router = useRouter();
  const slug = String(params?.slug || '');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!slug) return;
    apiFetch(`/api/public/deals/${slug}`)
      .then((res) => {
        if (res?.roomCode) router.replace(`/room/${res.roomCode}`);
      })
      .catch((err: any) => {
        setError(err.message || 'Đường dẫn phòng không tồn tại.');
      });
  }, [slug, router]);

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#141413]">
      <PublicHeader />
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        {error ? (
          <div className="paper-card rounded-2xl p-6 text-xs text-[#991B1B]">
            {error}
          </div>
        ) : (
          <p className="text-xs text-[#7A766D]">
            Đang chuyển hướng tới cổng bảo mật phòng giao dịch PactVault...
          </p>
        )}
      </div>
    </div>
  );
}
