'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import AdminShell from '@/components/admin/AdminShell';
import { apiFetch } from '@/lib/http';
import { formatDateShort, formatVnd } from '@/lib/format';

export default function AdminReferralsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<any>('/api/admin/referrals');
      setData(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const p = data?.policy || {};
  const st = data?.stats || {};

  return (
    <AdminShell
      title="Chiến dịch Affiliate & Chống trục lợi"
      subtitle="Theo dõi chuyển đổi mã REF, bảng xếp hạng đối tác giới thiệu và nhật ký gửi Email hệ thống"
      actions={
        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#F5F3EE] px-3 py-1.5 text-xs font-medium text-[#141413] hover:bg-[#EDEAE2]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Làm mới</span>
        </button>
      }
    >
      {loading && !data ? (
        <div className="py-16 text-center text-xs text-[#6E6B63]">
          Đang tải thống kê chiến dịch giới thiệu...
        </div>
      ) : (
        <div className="space-y-8">
          <section className="grid grid-cols-1 divide-y divide-[#EDEAE2] border-b border-[#EDEAE2] pb-5 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="py-2 sm:py-0 sm:pr-6">
              <p className="text-xs text-[#6E6B63]">Đăng ký hợp lệ qua link REF</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#141413]">
                {st.totalSignupsViaRef || 0}
              </p>
              <p className="mt-0.5 text-[11px] text-[#6E6B63]">
                Ưu đãi mở khóa khi trả phí: -{p.firstOrderDiscountPercent || 10}% & +{p.firstOrderBonusDays || 7} ngày (0% buff email ảo)
              </p>
            </div>
            <div className="py-2 sm:px-6 sm:py-0">
              <p className="text-xs text-[#6E6B63]">Đơn trả phí phát sinh hoa hồng</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#15803D]">
                {st.totalPaidCommissionsCount || 0}
              </p>
              <p className="mt-0.5 text-[11px] text-[#6E6B63]">
                Tỷ lệ chia sẻ: {p.commissionPercent || 20}% doanh thu thực SePay
              </p>
            </div>
            <div className="py-2 sm:py-0 sm:pl-6">
              <p className="text-xs text-[#6E6B63]">Lượt tự giới thiệu bị chặn (Anti-Fraud)</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#B45309]">
                {st.flaggedSelfReferralsCount || 0}
              </p>
              <p className="mt-0.5 text-[11px] text-[#6E6B63]">
                Kiểm tra trùng Email gốc, IP & STK thụ hưởng
              </p>
            </div>
          </section>

          <div className="grid gap-10 lg:grid-cols-2">
            <section>
              <h2 className="pb-3 text-sm font-semibold text-[#141413]">
                Nhật ký ghi nhận thưởng & kiểm duyệt REF
              </h2>
              {(!data?.recentRewards || data.recentRewards.length === 0) ? (
                <p className="py-4 text-xs text-[#6E6B63]">
                  Chưa có lượt giới thiệu nào được ghi nhận.
                </p>
              ) : (
                <div className="divide-y divide-[#EDEAE2] border-t border-[#EDEAE2] text-xs">
                  {data.recentRewards.slice(0, 12).map((r: any) => (
                    <div key={r.id} className="flex items-center justify-between gap-3 py-3">
                      <div>
                        <p className="font-medium text-[#141413]">
                          {r.referrerName} → {r.referredName} ({r.referredEmailMasked})
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6E6B63]">
                          {r.fraudReason
                            ? `Chặn: ${r.fraudReason}`
                            : r.eventType === 'PAID_COMMISSION'
                              ? `Hoa hồng đơn ${r.sourceOrderCode}`
                              : 'Thưởng đăng ký mới'}{' '}
                          • {formatDateShort(r.createdAt)}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono font-semibold text-[#15803D]">
                        {r.status === 'FLAGGED_SELF_REFERRAL'
                          ? '0 đ'
                          : r.commissionAmount > 0
                            ? `+${formatVnd(r.commissionAmount)}`
                            : r.bonusAiGranted > 0
                              ? `+${r.bonusAiGranted} AI`
                              : 'Chờ trả phí'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <h2 className="pb-3 text-sm font-semibold text-[#141413]">
                Nhật ký gửi Email khôi phục gần đây
              </h2>
              {(!data?.recentOutbox || data.recentOutbox.length === 0) ? (
                <p className="py-4 text-xs text-[#6E6B63]">
                  Chưa có Email khôi phục mật khẩu nào được gửi trong phiên này.
                </p>
              ) : (
                <div className="divide-y divide-[#EDEAE2] border-t border-[#EDEAE2] text-xs">
                  {data.recentOutbox.map((m: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#141413]">{m.toEmail}</p>
                        <p className="mt-0.5 truncate text-[11px] text-[#6E6B63]">
                          {m.subject}
                        </p>
                      </div>
                      <span className="shrink-0 rounded bg-[#F0FDF4] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#15803D]">
                        {m.mode}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
