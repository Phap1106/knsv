'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2, FilePlus2, Loader2 } from 'lucide-react';
import PublicHeader from '@/components/layout/PublicHeader';
import { apiFetch } from '@/lib/http';
import { formatVnd } from '@/lib/format';

export default function StandaloneAddonApprovalPage() {
  const params = useParams();
  const token = String(params?.token || '');
  const [addon, setAddon] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    apiFetch(`/api/public/addons/${token}`)
      .then(setAddon)
      .catch((err: any) => setError(err.message || 'Không tìm thấy phụ lục'))
      .finally(() => setLoading(false));
  }, [token]);

  const handleApprove = async () => {
    setApproving(true);
    try {
      const updated = await apiFetch(`/api/public/addons/${token}/approve`, {
        method: 'POST',
      });
      setAddon(updated);
    } catch (err: any) {
      setError(err.message || 'Không thể xác nhận phụ lục');
    } finally {
      setApproving(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#141413] sm:bg-[#FAF9F6]">
      <PublicHeader />
      <div className="mx-auto max-w-lg px-4 py-6 sm:py-20">
        {loading ? (
          <div className="py-12 text-center text-xs text-[#7A766D]">
            Đang tải văn bản phụ lục...
          </div>
        ) : error || !addon ? (
          <div className="paper-card rounded-2xl p-6 text-center text-xs text-[#991B1B]">
            {error || 'Không tìm thấy thông tin phụ lục.'}
          </div>
        ) : (
          <div className="paper-sheet-elevated mobile-flat-card mobile-flat-card-last space-y-5 rounded-2xl py-2 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E2DA] pb-4">
              <span className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[#5C5952]">
                <FilePlus2 className="h-4 w-4 shrink-0 text-[#141413]" />
                <span>PactVault • Phụ lục bổ sung</span>
              </span>
              {addon.deal?.roomCode && (
                <span className="shrink-0 whitespace-nowrap font-mono text-xs text-[#7A766D]">
                  Phòng #{addon.deal.roomCode}
                </span>
              )}
            </div>

            <div>
              <p className="text-xs text-[#7A766D]">
                Thuộc dự án:{' '}
                <strong className="text-[#141413]">{addon.deal?.title}</strong>
              </p>
              <h1 className="mt-2 font-editorial text-2xl text-[#141413]">
                {addon.requestedItemSummary}
              </h1>
            </div>

            <div className="space-y-2 rounded-xl border border-[#E5E2DA] bg-[#FAF9F6] p-4 text-xs">
              <p className="font-semibold text-[#141413]">
                Căn cứ đối chiếu thỏa thuận gốc:
              </p>
              <p className="leading-relaxed text-[#5C5952]">{addon.aiReason}</p>
            </div>

            <div className="flex items-baseline justify-between gap-3 border-t border-[#E5E2DA] pt-4">
              <span className="text-sm font-medium text-[#4A4843]">
                Chi phí phụ lục cộng thêm
              </span>
              <span className="shrink-0 whitespace-nowrap font-mono text-xl font-semibold text-[#141413] sm:text-2xl">
                +{formatVnd(addon.suggestedFee)}
              </span>
            </div>

            {addon.addonStatus === 'APPROVED' ? (
              <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-4 text-xs font-medium text-[#15803D]">
                Phụ lục đã được xác nhận và cộng tự động vào tổng thanh toán của phòng #{addon.deal?.roomCode}.
              </div>
            ) : (
              <button
                onClick={handleApprove}
                disabled={approving}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#141413] px-5 py-3 text-sm font-semibold text-[#FAF9F6] transition hover:bg-[#2B2A27] disabled:opacity-50"
              >
                {approving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                <span>
                  Xác nhận đồng ý phụ lục (
                  <span className="whitespace-nowrap">
                    +{formatVnd(addon.suggestedFee)}
                  </span>
                  )
                </span>
              </button>
            )}

            {addon.deal?.roomCode && (
              <div className="pt-2 text-center">
                <Link
                  href={`/room/${addon.deal.roomCode}`}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C5952] hover:text-[#141413]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Quay lại phòng giao dịch #{addon.deal.roomCode}</span>
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
