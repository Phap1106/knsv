'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, RefreshCw } from 'lucide-react';
import AdminShell from '@/components/admin/AdminShell';
import { apiFetch } from '@/lib/http';
import { formatDateShort, formatVnd } from '@/lib/format';

export default function AdminOverviewPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<any>('/api/admin/overview');
      setData(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const k = data?.kpis || {};

  return (
    <AdminShell
      title="Tổng quan Kinh doanh"
      subtitle="Số liệu doanh thu thực thu từ cổng SePay (đã tách bạch 100% các gói Admin cấp miễn phí)"
      actions={
        <button
          type="button"
          onClick={() => void loadOverview()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#F5F3EE] px-3 py-1.5 text-xs font-medium text-[#141413] hover:bg-[#EDEAE2]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Làm mới</span>
        </button>
      }
    >
      {loading && !data ? (
        <div className="py-20 text-center text-xs text-[#6E6B63]">
          Đang tổng hợp số liệu vận hành...
        </div>
      ) : (
        <div className="space-y-8">
          {/* Dải 4 KPI phẳng — Không dùng nhiều hộp viền lồng nhau */}
          <section className="grid grid-cols-2 divide-y divide-[#EDEAE2] border-b border-[#EDEAE2] pb-6 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
            <div className="py-3 lg:py-0 lg:pr-6">
              <p className="text-xs text-[#6E6B63]">Doanh thu thực thu (SePay)</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-[#15803D]">
                {formatVnd(k.realRevenueVnd || 0)}
              </p>
              <p className="mt-1 text-[11px] text-[#6E6B63]">
                {k.realPaidOrdersCount || 0} đơn thực thu • 30 ngày:{' '}
                <strong className="font-mono text-[#141413]">
                  {formatVnd(k.revenue30dVnd || 0)}
                </strong>
              </p>
            </div>

            <div className="py-3 lg:px-6 lg:py-0">
              <p className="text-xs text-[#6E6B63]">Tài khoản & Phân loại gói</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-[#141413]">
                {k.totalUsers || 0}
              </p>
              <p className="mt-1 text-[11px] text-[#6E6B63]">
                Trả phí thực: <strong className="text-[#15803D]">{k.activePaidUsers || 0}</strong> •
                Admin cấp Free: <strong className="text-[#B45309]">{k.adminGrantedUsers || 0}</strong>
              </p>
            </div>

            <div className="py-3 lg:px-6 lg:py-0">
              <p className="text-xs text-[#6E6B63]">Giá trị Phòng giao dịch (GMV)</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-[#141413]">
                {formatVnd(k.totalDealGmvVnd || 0)}
              </p>
              <p className="mt-1 text-[11px] text-[#6E6B63]">
                {k.totalDeals || 0} phòng • Đã mở khóa 100%: <strong>{k.unlockedDeals || 0}</strong>
              </p>
            </div>

            <div className="py-3 lg:py-0 lg:pl-6">
              <p className="text-xs text-[#6E6B63]">Quỹ Affiliate & Lệnh rút chờ</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-[#141413]">
                {formatVnd(k.totalWalletLiabilityVnd || 0)}
              </p>
              <p className="mt-1 text-[11px] text-[#6E6B63]">
                {k.referredSignupsCount || 0} lượt mời • Chờ rút:{' '}
                <strong className="text-[#C2410C]">{k.pendingPayoutCount || 0} lệnh</strong>
              </p>
            </div>
          </section>

          {/* 2 bảng phẳng ngắn gọn, nội dung vừa đủ */}
          <div className="grid gap-10 lg:grid-cols-2">
            <section>
              <div className="flex items-center justify-between pb-3">
                <h2 className="text-sm font-semibold text-[#141413]">
                  Đơn nâng cấp thu tiền thực gần nhất
                </h2>
                <Link
                  href="/admin/finance"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#5C5952] hover:text-[#141413]"
                >
                  <span>Sổ cái đầy đủ</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {(!data?.recentRealOrders || data.recentRealOrders.length === 0) ? (
                <p className="py-6 text-xs text-[#6E6B63]">
                  Chưa phát sinh đơn nâng cấp trả phí thực tế.
                </p>
              ) : (
                <div className="divide-y divide-[#EDEAE2] border-t border-[#EDEAE2] text-xs">
                  {data.recentRealOrders.map((o: any) => (
                    <div key={o.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#141413]">
                          {o.userName}{' '}
                          <span className="font-normal text-[#6E6B63]">({o.userEmail})</span>
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-[#6E6B63]">
                          {o.upgradeCode} • Gói {o.targetPlan} • {formatDateShort(o.paidAt)}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono font-semibold text-[#15803D]">
                        +{formatVnd(o.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <div className="flex items-center justify-between pb-3">
                <h2 className="text-sm font-semibold text-[#141413]">
                  Phòng giao dịch hoạt động gần đây
                </h2>
                <Link
                  href="/admin/users"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#5C5952] hover:text-[#141413]"
                >
                  <span>Quản lý chủ phòng</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {(!data?.recentDeals || data.recentDeals.length === 0) ? (
                <p className="py-6 text-xs text-[#6E6B63]">
                  Chưa có phòng giao dịch nào trên hệ thống.
                </p>
              ) : (
                <div className="divide-y divide-[#EDEAE2] border-t border-[#EDEAE2] text-xs">
                  {data.recentDeals.map((d: any) => (
                    <div key={d.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#141413]">
                          #{d.roomCode} — {d.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6E6B63]">
                          Khách: {d.clientName} • Trạng thái: {d.dealStatus}
                        </p>
                      </div>
                      <div className="shrink-0 text-right font-mono">
                        <p className="font-semibold text-[#141413]">
                          {formatVnd(d.totalValue)}
                        </p>
                        <p className="text-[11px] text-[#15803D]">
                          Đã thu: {formatVnd(d.paidAmount)}
                        </p>
                      </div>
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
