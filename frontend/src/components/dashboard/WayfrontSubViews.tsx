'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { ArrowRight, Bot, Eye, Receipt, Users } from 'lucide-react';
import { formatVnd, getInitials } from '@/lib/format';

export function WayfrontAllTasksSubView({ deals }: { deals: any[] }) {
  const allTasks = useMemo(() => {
    const list: any[] = [];
    for (const d of deals) {
      for (const t of d.activeTasksSummary || []) {
        list.push({
          ...t,
          dealId: d.id,
          roomCode: d.roomCode,
          clientName: d.clientName,
          dealTitle: d.title,
        });
      }
    }
    return list;
  }, [deals]);

  if (allTasks.length === 0) {
    return (
      <div className="mt-6 rounded-xl border border-[#EAECF0] bg-[#FAFBFD] px-6 py-14 text-center">
        <Bot className="mx-auto h-7 w-7 text-[#2563EB]" />
        <p className="mt-2.5 text-sm font-semibold text-[#0F172A]">
          Chưa có Task phát sinh nào đang chờ xử lý
        </p>
        <p className="mx-auto mt-1 max-w-md text-xs text-[#64748B]">
          Khi khách hàng gõ <code className="font-mono text-[#0F172A]">@bot nội dung việc thêm</code> trong bất kỳ phòng giao dịch nào, yêu cầu sẽ tự động gom về bảng điều phối này để bạn báo giá nhanh.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-4 border-t border-[#EAECF0]">
      <div className="divide-y divide-[#EAECF0] lg:hidden">
        {allTasks.map((t) => {
          const isWaiting =
            t.status === 'WAITING_FREELANCER' ||
            t.status === 'NEGOTIATING' ||
            t.status === 'CLIENT_REQUESTED';
          return (
            <div key={t.id} className="space-y-2 py-3.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-[#0F172A]">
                    {t.clientName}{' '}
                    <span className="font-mono text-[11px] font-normal text-[#64748B]">
                      #{t.roomCode}
                    </span>
                  </p>
                  <p className="mt-0.5 font-semibold text-[#0F172A]">{t.title}</p>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    t.status === 'APPROVED'
                      ? 'bg-[#ECFDF3] text-[#15803D]'
                      : isWaiting
                        ? 'bg-[#FFFBEB] text-[#B45309]'
                        : 'bg-[#EFF6FF] text-[#1D4ED8]'
                  }`}
                >
                  {t.status === 'APPROVED'
                    ? 'Đã gộp vào HĐ'
                    : isWaiting
                      ? 'Chờ bạn báo giá'
                      : 'Chờ khách đồng ý'}
                </span>
              </div>
              <div className="flex items-center justify-between pt-0.5">
                <span className="font-mono font-semibold text-[#0F172A]">
                  {isWaiting && t.fee === 0 ? 'Chờ nhập giá' : `+${formatVnd(t.fee)}`}
                </span>
                <Link
                  href={`/dashboard/deals/${t.dealId}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-[#2563EB] hover:bg-[#EFF6FF]"
                >
                  <span>{isWaiting ? 'Báo giá ngay' : 'Xem phòng'}</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      <div className="hidden overflow-x-auto lg:block">
      <table className="w-full min-w-[700px] border-collapse text-left text-[13px]">
        <thead>
          <tr className="border-b border-[#EAECF0] bg-[#FAFBFD] text-[11.5px] font-medium text-[#64748B]">
            <th className="px-3 py-2.5">Phòng / Khách hàng</th>
            <th className="px-3 py-2.5">Hạng mục yêu cầu thêm</th>
            <th className="px-3 py-2.5">Nguồn tạo</th>
            <th className="px-3 py-2.5">Báo giá</th>
            <th className="px-3 py-2.5">Trạng thái</th>
            <th className="px-3 py-2.5 text-right">Xử lý</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F1F5F9]">
          {allTasks.map((t) => {
            const isWaiting =
              t.status === 'WAITING_FREELANCER' ||
              t.status === 'NEGOTIATING' ||
              t.status === 'CLIENT_REQUESTED';
            return (
              <tr key={t.id} className="hover:bg-[#F8FAFC]">
                <td className="px-3 py-3.5">
                  <p className="font-medium text-[#0F172A]">{t.clientName}</p>
                  <p className="font-mono text-[11px] text-[#64748B]">#{t.roomCode}</p>
                </td>
                <td className="max-w-xs px-3 py-3.5">
                  <p className="truncate font-semibold text-[#0F172A]">{t.title}</p>
                  <p className="truncate text-[11.5px] text-[#64748B]">{t.dealTitle}</p>
                </td>
                <td className="px-3 py-3.5">
                  <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 font-mono text-[11px] font-medium text-[#475569]">
                    {t.creationMode === 'BOT_TAG' ? '@bot tự động' : 'Thủ công'}
                  </span>
                </td>
                <td className="px-3 py-3.5 font-mono font-semibold text-[#0F172A]">
                  {isWaiting && t.fee === 0 ? 'Chờ nhập giá' : `+${formatVnd(t.fee)}`}
                </td>
                <td className="px-3 py-3.5">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${
                      t.status === 'APPROVED'
                        ? 'bg-[#ECFDF3] text-[#15803D]'
                        : isWaiting
                          ? 'bg-[#FFFBEB] text-[#B45309]'
                          : 'bg-[#EFF6FF] text-[#1D4ED8]'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        t.status === 'APPROVED'
                          ? 'bg-[#22C55E]'
                          : isWaiting
                            ? 'bg-[#F59E0B]'
                            : 'bg-[#3B82F6]'
                      }`}
                    />
                    {t.status === 'APPROVED'
                      ? 'Đã gộp vào HĐ'
                      : isWaiting
                        ? 'Chờ bạn báo giá'
                        : 'Chờ khách đồng ý'}
                  </span>
                </td>
                <td className="px-3 py-3.5 text-right">
                  <Link
                    href={`/dashboard/deals/${t.dealId}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-[#2563EB] hover:bg-[#EFF6FF]"
                  >
                    <span>{isWaiting ? 'Báo giá ngay' : 'Xem phòng'}</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
    </div>
  );
}

export function WayfrontClientsSubView({ deals }: { deals: any[] }) {
  const clients = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        dealsCount: number;
        totalVisits: number;
        totalValue: number;
        paidValue: number;
        latestDealId: string;
        latestRoomCode: string;
      }
    >();
    for (const d of deals) {
      const key = String(d.clientName || 'Khách hàng').trim();
      const prev = map.get(key) || {
        name: key,
        dealsCount: 0,
        totalVisits: 0,
        totalValue: 0,
        paidValue: 0,
        latestDealId: d.id,
        latestRoomCode: d.roomCode,
      };
      prev.dealsCount += 1;
      prev.totalVisits += Number(d.clientVisitsCount || 0);
      prev.totalValue += Number(d.totalAmount || 0);
      prev.paidValue += Number(d.paidAmount || 0);
      map.set(key, prev);
    }
    return Array.from(map.values());
  }, [deals]);

  if (clients.length === 0) {
    return (
      <div className="mt-6 rounded-xl border border-[#EAECF0] bg-[#FAFBFD] px-6 py-14 text-center">
        <Users className="mx-auto h-7 w-7 text-[#64748B]" />
        <p className="mt-2 text-sm font-semibold text-[#0F172A]">Chưa có dữ liệu khách hàng</p>
      </div>
    );
  }

  return (
    <div className="mt-4 border-t border-[#EAECF0]">
      <div className="divide-y divide-[#EAECF0] lg:hidden">
        {clients.map((c) => (
          <div key={c.name} className="space-y-2 py-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[11px] font-bold text-[#1D4ED8]">
                  {getInitials(c.name, 'KH')}
                </span>
                <span className="font-semibold text-[#0F172A]">{c.name}</span>
              </div>
              <Link
                href={`/dashboard/deals/${c.latestDealId}`}
                className="font-mono text-xs font-semibold text-[#2563EB] hover:underline"
              >
                #{c.latestRoomCode} →
              </Link>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#64748B]">
              <span>
                {c.dealsCount} phòng · {c.totalVisits} lượt mở link
              </span>
              <span className="font-mono font-semibold text-[#0F172A]">
                Đã thu {formatVnd(c.paidValue)} / {formatVnd(c.totalValue)}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="hidden overflow-x-auto lg:block">
      <table className="w-full min-w-[680px] border-collapse text-left text-[13px]">
        <thead>
          <tr className="border-b border-[#EAECF0] bg-[#FAFBFD] text-[11.5px] font-medium text-[#64748B]">
            <th className="px-3 py-2.5">Khách hàng</th>
            <th className="px-3 py-2.5">Số dự án</th>
            <th className="px-3 py-2.5">Tương tác link</th>
            <th className="px-3 py-2.5">Tổng giá trị HĐ</th>
            <th className="px-3 py-2.5">Đã thanh toán</th>
            <th className="px-3 py-2.5 text-right">Phòng gần nhất</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F1F5F9]">
          {clients.map((c) => (
            <tr key={c.name} className="hover:bg-[#F8FAFC]">
              <td className="px-3 py-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[11px] font-bold text-[#1D4ED8]">
                    {getInitials(c.name, 'KH')}
                  </span>
                  <span className="font-semibold text-[#0F172A]">{c.name}</span>
                </div>
              </td>
              <td className="px-3 py-3.5 font-mono text-xs">{c.dealsCount} phòng</td>
              <td className="px-3 py-3.5 text-xs text-[#64748B]">
                <span className="inline-flex items-center gap-1">
                  <Eye className="h-3.5 w-3.5" />
                  {c.totalVisits} lượt mở link
                </span>
              </td>
              <td className="px-3 py-3.5 font-mono font-semibold text-[#0F172A]">
                {formatVnd(c.totalValue)}
              </td>
              <td className="px-3 py-3.5 font-mono font-semibold text-[#15803D]">
                {formatVnd(c.paidValue)}
              </td>
              <td className="px-3 py-3.5 text-right">
                <Link
                  href={`/dashboard/deals/${c.latestDealId}`}
                  className="font-mono text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  #{c.latestRoomCode} →
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}

export function WayfrontInvoicesSubView({ deals }: { deals: any[] }) {
  if (deals.length === 0) {
    return (
      <div className="mt-6 rounded-xl border border-[#EAECF0] bg-[#FAFBFD] px-6 py-14 text-center">
        <Receipt className="mx-auto h-7 w-7 text-[#64748B]" />
        <p className="mt-2 text-sm font-semibold text-[#0F172A]">Chưa có sổ đối soát thanh toán</p>
      </div>
    );
  }

  return (
    <div className="mt-4 border-t border-[#EAECF0]">
      <div className="divide-y divide-[#EAECF0] lg:hidden">
        {deals.map((d) => {
          const paid = d.remainingAmount === 0 || d.dealStatus === 'COMPLETED_UNLOCKED';
          return (
            <div key={d.id} className="space-y-2 py-3.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-mono text-[11px] font-bold text-[#64748B]">
                    {d.paymentCode}
                  </span>
                  <Link
                    href={`/dashboard/deals/${d.id}`}
                    className="mt-0.5 block font-semibold text-[#0F172A] hover:text-[#2563EB]"
                  >
                    {d.clientName} — {d.title}
                  </Link>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    paid
                      ? 'bg-[#ECFDF3] text-[#15803D]'
                      : 'bg-[#EFF6FF] text-[#1D4ED8]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      paid ? 'bg-[#22C55E]' : 'bg-[#3B82F6]'
                    }`}
                  />
                  {paid ? 'Đã thu đủ' : 'Chưa thu'}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11.5px]">
                <span className="text-[#15803D]">Đã thu: {formatVnd(d.paidAmount)}</span>
                <span className="font-semibold text-[#0F172A]">
                  Còn lại: {formatVnd(d.remainingAmount)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="hidden overflow-x-auto lg:block">
      <table className="w-full min-w-[700px] border-collapse text-left text-[13px]">
        <thead>
          <tr className="border-b border-[#EAECF0] bg-[#FAFBFD] text-[11.5px] font-medium text-[#64748B]">
            <th className="px-3 py-2.5">Mã VietQR</th>
            <th className="px-3 py-2.5">Khách hàng & Dự án</th>
            <th className="px-3 py-2.5">Gốc + Phụ lục</th>
            <th className="px-3 py-2.5">Đã thu</th>
            <th className="px-3 py-2.5">Còn phải thu</th>
            <th className="px-3 py-2.5">Trạng thái</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F1F5F9]">
          {deals.map((d) => {
            const paid = d.remainingAmount === 0 || d.dealStatus === 'COMPLETED_UNLOCKED';
            return (
              <tr key={d.id} className="hover:bg-[#F8FAFC]">
                <td className="px-3 py-3.5 font-mono text-xs font-bold text-[#0F172A]">
                  {d.paymentCode}
                </td>
                <td className="max-w-xs px-3 py-3.5">
                  <Link
                    href={`/dashboard/deals/${d.id}`}
                    className="block truncate font-semibold text-[#0F172A] hover:text-[#2563EB]"
                  >
                    {d.clientName} — {d.title}
                  </Link>
                </td>
                <td className="px-3 py-3.5 font-mono text-xs text-[#475569]">
                  {formatVnd(d.baseAmount)}
                  {d.extraAmount > 0 ? ` + ${formatVnd(d.extraAmount)}` : ''}
                </td>
                <td className="px-3 py-3.5 font-mono text-xs font-semibold text-[#15803D]">
                  {formatVnd(d.paidAmount)}
                </td>
                <td className="px-3 py-3.5 font-mono text-xs font-semibold text-[#0F172A]">
                  {formatVnd(d.remainingAmount)}
                </td>
                <td className="px-3 py-3.5">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${
                      paid
                        ? 'bg-[#ECFDF3] text-[#15803D]'
                        : 'bg-[#EFF6FF] text-[#1D4ED8]'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        paid ? 'bg-[#22C55E]' : 'bg-[#3B82F6]'
                      }`}
                    />
                    {paid ? 'Đã thu đủ' : 'Chưa thu'}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
    </div>
  );
}
