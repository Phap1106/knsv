'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  FolderPlus,
  Link2,
  ListFilter,
  MessageSquare,
  Plus,
  Search,
} from 'lucide-react';
import { buildInviteShareText, formatVnd } from '@/lib/format';
import WayfrontDealMobileCards from './WayfrontDealMobileCards';

type QuickBucket = 'unpaid' | 'paid' | 'attention' | 'all';

function resolveWayfrontStatusPill(deal: any) {
  if (deal.dealStatus === 'DISPUTED') {
    return {
      label: 'Khiếu nại',
      dotCls: 'bg-[#EF4444]',
      pillCls: 'bg-[#FEF2F2] text-[#B91C1C]',
    };
  }
  if (deal.dealStatus === 'COMPLETED_UNLOCKED' || deal.remainingAmount === 0) {
    return {
      label: 'Đã thu đủ',
      dotCls: 'bg-[#22C55E]',
      pillCls: 'bg-[#ECFDF3] text-[#15803D]',
    };
  }
  if (deal.waitingTasksCount > 0) {
    return {
      label: `${deal.waitingTasksCount} Task chờ giá`,
      dotCls: 'bg-[#F59E0B]',
      pillCls: 'bg-[#FFFBEB] text-[#B45309]',
    };
  }
  if (deal.clientTransferNotifiedAt) {
    return {
      label: 'Khách báo đã CK',
      dotCls: 'bg-[#10B981]',
      pillCls: 'bg-[#ECFDF3] text-[#047857]',
    };
  }
  if (!deal.clientConfirmedAt) {
    return {
      label: 'Chờ khách ký',
      dotCls: 'bg-[#64748B]',
      pillCls: 'bg-[#F1F5F9] text-[#475569]',
    };
  }
  return {
    label: 'Chưa tất toán',
    dotCls: 'bg-[#3B82F6]',
    pillCls: 'bg-[#EFF6FF] text-[#1D4ED8]',
  };
}

function buildHumanProgressMicrocopy(deal: any): string {
  const parts: string[] = [`HĐ v${deal.agreementVersion || 1}.0`];
  if (deal.waitingTasksCount > 0) {
    parts.push(`${deal.waitingTasksCount} yêu cầu @bot chờ bạn báo giá`);
  } else if (deal.pendingQuotesCount > 0) {
    parts.push(`${deal.pendingQuotesCount} báo giá chờ khách đồng ý`);
  } else if (deal.dealStatus === 'REVISION_REQUESTED') {
    parts.push('Khách đang chờ bản chỉnh sửa mới');
  } else if ((deal.filesCount || 0) > 0) {
    parts.push(
      deal.dealStatus === 'COMPLETED_UNLOCKED'
        ? `Đã bàn giao & mở khóa ${deal.filesCount} tệp gốc`
        : `Đã giao ${deal.filesCount} tệp • Chờ nghiệm thu/thanh toán`,
    );
  } else if (!deal.clientConfirmedAt) {
    parts.push('Gửi link mời để khách ký xác nhận');
  } else {
    parts.push(`Đang làm • Sửa ${deal.usedRevisions || 0}/${deal.maxFreeRevisions || 0}`);
  }
  return parts.join(' · ');
}

export default function WayfrontDealsTable({
  deals,
  loading,
}: {
  deals: any[];
  loading: boolean;
}) {
  const [bucket, setBucket] = useState<QuickBucket>('all');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [filterDropdownOpen, setFilterDropdownOpen] = useState(false);
  const filterMenuRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!filterDropdownOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (
        filterMenuRef.current &&
        !filterMenuRef.current.contains(e.target as Node)
      ) {
        setFilterDropdownOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFilterDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [filterDropdownOpen]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const unpaid = deals.filter(
      (d) => d.dealStatus !== 'COMPLETED_UNLOCKED' && Number(d.remainingAmount || 0) > 0,
    ).length;
    const paid = deals.filter(
      (d) => d.dealStatus === 'COMPLETED_UNLOCKED' || Number(d.remainingAmount || 0) === 0,
    ).length;
    const attention = deals.filter(
      (d) =>
        (d.waitingTasksCount || 0) > 0 ||
        Boolean(d.clientTransferNotifiedAt && d.dealStatus !== 'COMPLETED_UNLOCKED') ||
        d.dealStatus === 'REVISION_REQUESTED' ||
        d.dealStatus === 'DISPUTED',
    ).length;
    return { unpaid, paid, attention, all: deals.length };
  }, [deals]);

  const filtered = useMemo(() => {
    return deals.filter((d) => {
      if (bucket === 'unpaid') {
        if (d.dealStatus === 'COMPLETED_UNLOCKED' || Number(d.remainingAmount || 0) === 0) {
          return false;
        }
      } else if (bucket === 'paid') {
        if (d.dealStatus !== 'COMPLETED_UNLOCKED' && Number(d.remainingAmount || 0) > 0) {
          return false;
        }
      } else if (bucket === 'attention') {
        const urgent =
          (d.waitingTasksCount || 0) > 0 ||
          Boolean(d.clientTransferNotifiedAt && d.dealStatus !== 'COMPLETED_UNLOCKED') ||
          d.dealStatus === 'REVISION_REQUESTED' ||
          d.dealStatus === 'DISPUTED';
        if (!urgent) return false;
      }

      if (statusFilter !== 'ALL' && d.dealStatus !== statusFilter) {
        return false;
      }

      if (query.trim()) {
        const q = query.toLowerCase();
        const hit =
          String(d.title || '').toLowerCase().includes(q) ||
          String(d.clientName || '').toLowerCase().includes(q) ||
          String(d.roomCode || '').includes(q) ||
          String(d.paymentCode || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [deals, bucket, statusFilter, query]);

  const handleCopyLink = (deal: any) => {
    navigator.clipboard.writeText(buildInviteShareText(deal, 'LINK'));
    setCopiedId(deal.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const toggleAll = () => {
    if (selectedIds.length === filtered.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((d) => d.id));
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const filterTabs: { id: QuickBucket; label: string; count: number }[] = [
    { id: 'unpaid', label: 'Chưa thu', count: counts.unpaid },
    { id: 'paid', label: 'Đã thu', count: counts.paid },
    { id: 'attention', label: 'Cần xử lý', count: counts.attention },
    { id: 'all', label: 'Tất cả', count: counts.all },
  ];

  return (
    <div className="mt-4">
      {/* Wayfront Sub-Filter Bar ("Unpaid 2 | Paid 2 | All" + Search & Filter Button) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
          {filterTabs.map((t) => {
            const active = bucket === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setBucket(t.id)}
                className={`relative inline-flex items-center gap-1.5 border-b-2 pb-1.5 transition ${
                  active
                    ? 'border-[#2563EB] font-semibold text-[#0F172A] dark:border-[#60A5FA] dark:text-[#F5F6FA]'
                    : 'border-transparent font-medium text-[#64748B] hover:text-[#0F172A] dark:text-[#858BA0] dark:hover:text-[#F5F6FA]'
                }`}
              >
                <span>{t.label}</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] ${
                    active
                      ? 'bg-[#EFF6FF] font-semibold text-[#2563EB] dark:bg-[#172554]/60 dark:text-[#60A5FA]'
                      : 'bg-[#F1F5F9] text-[#64748B] dark:bg-[#1E2436] dark:text-[#858BA0]'
                  }`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex w-full items-center gap-2.5 sm:w-auto sm:gap-2">
          <div className="relative min-w-0 flex-1 sm:flex-initial">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#94A3B8] dark:text-[#64748B]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm khách, mã phòng..."
              className="w-full rounded-lg border border-[#E2E8F0] bg-white py-1.5 pl-8 pr-2.5 text-xs text-[#0F172A] outline-none transition focus:border-[#2563EB] dark:border-[#2A3045] dark:bg-[#151824] dark:text-[#F5F6FA] sm:w-52 sm:focus:w-60"
            />
          </div>

          <div ref={filterMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setFilterDropdownOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                statusFilter !== 'ALL'
                  ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] dark:bg-[#172554]/60 dark:text-[#60A5FA]'
                  : 'border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC] dark:border-[#2A3045] dark:bg-[#151824] dark:text-[#CBD5E1] dark:hover:bg-[#1B1F30]'
              }`}
            >
              <ListFilter className="h-3.5 w-3.5" />
              <span>Bộ lọc</span>
            </button>

            {filterDropdownOpen && (
              <div className="absolute right-0 z-30 mt-1.5 w-48 rounded-xl border border-[#E2E8F0] bg-white p-1.5 text-xs shadow-lg dark:border-[#23273A] dark:bg-[#151824]">
                {[
                  ['ALL', 'Tất cả giai đoạn'],
                  ['WAITING_CONFIRM', 'Chờ khách ký HĐ'],
                  ['IN_PROGRESS', 'Đang thực hiện'],
                  ['DELIVERED_LOCKED', 'Đã giao • Chờ thu tiền'],
                  ['REVISION_REQUESTED', 'Khách yêu cầu sửa'],
                  ['COMPLETED_UNLOCKED', 'Đã thu đủ & Mở khóa'],
                  ['DISPUTED', 'Đang có khiếu nại'],
                ].map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      setStatusFilter(val);
                      setFilterDropdownOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left ${
                      statusFilter === val
                        ? 'bg-[#EFF6FF] font-semibold text-[#1D4ED8]'
                        : 'text-[#475569] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Wayfront Crisp Full-Width Data Table */}
      <div className="overflow-x-auto border-t border-[#EAECF0] dark:border-[#23273A]">
        {loading ? (
          <div className="py-16 text-center text-xs text-[#64748B] dark:text-[#858BA0]">
            Đang đồng bộ danh sách công việc...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#EFF6FF] text-[#2563EB] dark:bg-[#172554]/60 dark:text-[#60A5FA]">
              <FolderPlus className="h-5 w-5" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-[#0F172A] dark:text-[#F5F6FA]">
              {deals.length === 0
                ? 'Chưa có phòng công việc nào'
                : 'Không có công việc khớp bộ lọc hiện tại'}
            </h3>
            <p className="mx-auto mt-1 max-w-sm text-xs text-[#64748B] dark:text-[#858BA0]">
              {deals.length === 0
                ? 'Khởi tạo phòng thỏa thuận đầu tiên để quản lý tiến độ, nhận task tự động từ @bot và thu tiền qua VietQR.'
                : 'Hãy chọn tab Tất cả hoặc xóa từ khóa tìm kiếm.'}
            </p>
            {deals.length === 0 && (
              <Link
                href="/dashboard/deals/new"
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>+ Tạo phòng mới</span>
              </Link>
            )}
          </div>
        ) : (
          <>
            <WayfrontDealMobileCards
              deals={filtered}
              copiedId={copiedId}
              resolveStatusPill={resolveWayfrontStatusPill}
              buildProgressMicrocopy={buildHumanProgressMicrocopy}
              onCopyLink={handleCopyLink}
            />

            <table className="hidden w-full border-collapse text-left lg:table">
            <thead>
              <tr className="border-b border-[#EAECF0] bg-[#FAFBFD] text-[11.5px] font-medium text-[#64748B] dark:border-[#23273A] dark:bg-[#151824] dark:text-[#858BA0]">
                <th className="w-9 px-2.5 py-2.5">
                  <input
                    type="checkbox"
                    checked={
                      filtered.length > 0 && selectedIds.length === filtered.length
                    }
                    onChange={toggleAll}
                    className="h-3.5 w-3.5 rounded border-[#CBD5E1] accent-[#2563EB]"
                  />
                </th>
                <th className="px-2.5 py-2.5">Ngày / Hạn</th>
                <th className="px-2.5 py-2.5">Khách hàng</th>
                <th className="px-2.5 py-2.5">Công việc & Tiến độ</th>
                <th className="px-2.5 py-2.5">Giá trị</th>
                <th className="px-2.5 py-2.5">Trạng thái</th>
                <th className="px-2.5 py-2.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-[13px] dark:divide-[#1E2233]">
              {filtered.map((deal) => {
                const pill = resolveWayfrontStatusPill(deal);
                const dObj = deal.createdAt ? new Date(deal.createdAt) : null;
                const dateStr = dObj
                  ? `${String(dObj.getDate()).padStart(2, '0')} Thg ${
                      dObj.getMonth() + 1
                    }`
                  : 'Hôm nay';

                return (
                  <tr
                    key={deal.id}
                    className="group transition hover:bg-[#F8FAFC] dark:hover:bg-[#151824]"
                  >
                    <td className="px-2.5 py-3.5 align-middle">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(deal.id)}
                        onChange={() => toggleOne(deal.id)}
                        className="h-3.5 w-3.5 rounded border-[#CBD5E1] accent-[#2563EB]"
                      />
                    </td>

                    <td className="whitespace-nowrap px-2.5 py-3.5 align-middle">
                      <p className="text-xs font-medium text-[#334155] dark:text-[#CBD5E1]">
                        {dateStr}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#94A3B8] dark:text-[#64748B]">
                        Hạn {deal.deadlineDays || 3} ngày
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-2.5 py-3.5 align-middle">
                      <p className="font-medium text-[#0F172A] dark:text-[#F5F6FA]">
                        {deal.clientName}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#64748B] dark:text-[#858BA0]">
                        #{deal.roomCode} · PIN {deal.roomPin}
                        {deal.clientVisitsCount > 0
                          ? ` · ${deal.clientVisitsCount} lượt xem`
                          : ''}
                      </p>
                    </td>

                    <td className="max-w-[215px] px-2.5 py-3.5 align-middle xl:max-w-[310px]">
                      <Link
                        href={`/dashboard/deals/${deal.id}`}
                        className="block truncate font-semibold text-[#0F172A] group-hover:text-[#2563EB] dark:text-[#F5F6FA] dark:group-hover:text-[#60A5FA]"
                      >
                        {deal.title}
                      </Link>
                      <p className="mt-0.5 truncate text-[11.5px] text-[#64748B] dark:text-[#858BA0]">
                        {buildHumanProgressMicrocopy(deal)}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-2.5 py-3.5 align-middle">
                      <p className="font-mono text-[13px] font-semibold text-[#0F172A] dark:text-[#F5F6FA]">
                        {formatVnd(deal.totalAmount)}
                      </p>
                      {deal.extraAmount > 0 ? (
                        <p className="mt-0.5 font-mono text-[11px] text-[#2563EB] dark:text-[#60A5FA]">
                          +{formatVnd(deal.extraAmount)} phụ lục
                        </p>
                      ) : deal.remainingAmount > 0 && deal.paidAmount > 0 ? (
                        <p className="mt-0.5 font-mono text-[11px] text-[#64748B] dark:text-[#858BA0]">
                          Còn {formatVnd(deal.remainingAmount)}
                        </p>
                      ) : null}
                    </td>

                    <td className="whitespace-nowrap px-2.5 py-3.5 align-middle">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${pill.pillCls}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${pill.dotCls}`} />
                        {pill.label}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-2.5 py-3.5 text-right align-middle">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyLink(deal)}
                          title="Copy link mời gửi khách"
                          className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2 py-1 text-[11.5px] font-medium text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:border-[#2A3045] dark:bg-[#151824] dark:text-[#CBD5E1] dark:hover:bg-[#1E2436]"
                        >
                          {copiedId === deal.id ? (
                            <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                          ) : (
                            <Link2 className="h-3.5 w-3.5" />
                          )}
                          <span className="hidden lg:inline">
                            {copiedId === deal.id ? 'Đã chép' : 'Link'}
                          </span>
                        </button>

                        <Link
                          href={`/dashboard/messages?dealId=${deal.id}`}
                          aria-label="Mở chat và @bot"
                          title="Mở chat & @bot"
                          className="inline-flex items-center rounded-md border border-[#E2E8F0] bg-white p-1.5 text-[#475569] hover:bg-[#F1F5F9] hover:text-[#2563EB] dark:border-[#2A3045] dark:bg-[#151824] dark:text-[#CBD5E1] dark:hover:bg-[#1E2436]"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                        </Link>

                        <Link
                          href={`/dashboard/deals/${deal.id}`}
                          className="inline-flex items-center rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB] dark:border-[#2A3045] dark:bg-[#151824] dark:text-[#F5F6FA] dark:hover:border-[#3B82F6] dark:hover:text-[#60A5FA]"
                        >
                          Chi tiết
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </>
        )}
      </div>
    </div>
  );
}
