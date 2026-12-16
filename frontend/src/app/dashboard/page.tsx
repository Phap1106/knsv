'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  FolderPlus,
  Link2,
  MessageSquare,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import WorkspaceShell from '@/components/layout/WorkspaceShell';
import { DEAL_STATUS_META } from '@/lib/constants';
import { apiFetch } from '@/lib/http';
import { buildInviteShareText, formatVnd } from '@/lib/format';

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalDeals: 0,
    totalCollected: 0,
    totalScopeRescued: 0,
  });
  const [deals, setDeals] = useState<any[]>([]);
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    apiFetch('/api/deals')
      .then((res) => {
        setStats(res.stats);
        setDeals(res.deals || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleCopyLink = (deal: any) => {
    navigator.clipboard.writeText(buildInviteShareText(deal, 'LINK'));
    setCopiedId(deal.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const filtered = deals.filter((d) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      String(d.title || '').toLowerCase().includes(q) ||
      String(d.clientName || '').toLowerCase().includes(q) ||
      String(d.roomCode || '').includes(q)
    );
  });

  return (
    <WorkspaceShell
      title="Danh sách phòng giao dịch"
      actions={
        <Link
          href="/dashboard/deals/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#111318] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#262932]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Tạo phòng mới</span>
        </Link>
      }
    >
      {/* Clean 3-Stat Overview */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="paper-card rounded-xl bg-white p-4">
          <p className="text-xs text-[#667085]">Tổng số phòng</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#111318]">
            {stats.totalDeals}
          </p>
        </div>
        <div className="paper-card rounded-xl bg-white p-4">
          <p className="text-xs text-[#667085]">Doanh thu đã nhận</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#15803D]">
            {formatVnd(stats.totalCollected)}
          </p>
        </div>
        <div className="paper-card rounded-xl bg-white p-4">
          <p className="text-xs text-[#667085]">Phụ lục thu thêm</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#111318]">
            +{formatVnd(stats.totalScopeRescued)}
          </p>
        </div>
      </div>

      {/* Simple Room Directory */}
      <div className="paper-card mt-5 overflow-hidden rounded-xl bg-white">
        {deals.length > 1 && (
          <div className="border-b border-[#EAECF0] px-4 py-3">
            <div className="relative max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#98A2B3]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm tên khách hoặc mã phòng..."
                className="w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] py-1.5 pl-8 pr-3 text-xs text-[#111318] outline-none focus:border-[#111318] focus:bg-white"
              />
            </div>
          </div>
        )}

        {loading ? (
          <div className="px-6 py-14 text-center text-xs text-[#667085]">
            Đang tải danh sách phòng...
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#F2F4F7] text-[#111318]">
              <FolderPlus className="h-5 w-5" />
            </div>
            <h3 className="mt-3 text-base font-bold text-[#111318]">
              {deals.length === 0
                ? 'Chưa có phòng giao dịch nào'
                : 'Không tìm thấy phòng phù hợp'}
            </h3>
            <p className="mx-auto mt-1 max-w-sm text-xs text-[#667085]">
              {deals.length === 0
                ? 'Tạo phòng đầu tiên để xuất đường dẫn thỏa thuận, nhắn tin và nhận tiền VietQR từ khách hàng.'
                : 'Hãy thử lại với mã phòng hoặc tên khách khác.'}
            </p>
            {deals.length === 0 && (
              <Link
                href="/dashboard/deals/new"
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#18B418] px-4 py-2 text-xs font-semibold text-white hover:bg-[#149E14]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tạo phòng đầu tiên</span>
              </Link>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#EAECF0]">
            {filtered.map((deal) => {
              const st =
                DEAL_STATUS_META[deal.dealStatus] ||
                DEAL_STATUS_META.WAITING_CONFIRM;
              return (
                <div
                  key={deal.id}
                  className="flex flex-col justify-between gap-3 px-5 py-4 transition hover:bg-[#F8F9FB] sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-[#111318]">
                        #{deal.roomCode}
                      </span>
                      <span className="text-[#667085]">
                        PIN: <strong className="font-mono text-[#111318]">{deal.roomPin}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#667085]">
                        <Users className="h-3 w-3" />
                        {deal.activeParticipants}/{deal.maxParticipants}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${st.badgeClass}`}
                      >
                        {st.label}
                      </span>
                      <span className="rounded bg-[#F2F4F7] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#475467]">
                        v{deal.agreementVersion || 1}.0
                      </span>
                      {deal.waitingTasksCount > 0 && (
                        <span className="rounded-full border border-[#FEC84B] bg-[#FFFAEB] px-2 py-0.5 text-[10.5px] font-semibold text-[#B54708]">
                          {deal.waitingTasksCount} task @bot chờ giá
                        </span>
                      )}
                      {deal.clientTransferNotifiedAt &&
                        deal.dealStatus !== 'COMPLETED_UNLOCKED' && (
                          <span className="rounded-full border border-[#ABEFC6] bg-[#ECFDF3] px-2 py-0.5 text-[10.5px] font-semibold text-[#15803D]">
                            Khách báo đã CK
                          </span>
                        )}
                    </div>

                    <Link
                      href={`/dashboard/deals/${deal.id}`}
                      className="block truncate text-sm font-bold text-[#111318] hover:underline"
                    >
                      {deal.title}
                    </Link>

                    <p className="text-xs text-[#667085]">
                      Khách hàng: <strong className="font-medium text-[#344054]">{deal.clientName}</strong> • Tổng:{' '}
                      <strong className="font-mono text-[#111318]">{formatVnd(deal.totalAmount)}</strong>
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      onClick={() => handleCopyLink(deal)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#111318] hover:bg-[#F9FAFB]"
                    >
                      {copiedId === deal.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#15803D]" />
                          <span>Đã copy Link</span>
                        </>
                      ) : (
                        <>
                          <Link2 className="h-3.5 w-3.5" />
                          <span>Copy Link mời</span>
                        </>
                      )}
                    </button>

                    <Link
                      href={`/dashboard/messages?dealId=${deal.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#111318] hover:bg-[#F9FAFB]"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Nhắn tin</span>
                    </Link>

                    <Link
                      href={`/dashboard/deals/${deal.id}`}
                      className="inline-flex items-center rounded-lg bg-[#111318] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#262932]"
                    >
                      Mở phòng
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </WorkspaceShell>
  );
}
