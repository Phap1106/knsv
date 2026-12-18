'use client';

import React from 'react';
import {
  BellRing,
  CheckCircle2,
  Edit3,
  Loader2,
  Plus,
  Sparkles,
} from 'lucide-react';
import { formatVnd } from '@/lib/format';
import { resolveIgnitionScopeBadges } from '@/lib/deal-ui.util';

export interface ApprovedAddonItem {
  id: string;
  summary: string;
  fee: number;
  approvedContractVersion?: number | null;
}

export interface PendingQuoteItem {
  id: string;
  title: string;
  fee: number;
  addedDeadlineDays?: number;
  addedFreeRevisions?: number;
  addonToken: string;
  nextContractVersion: number;
}

interface IgnitionScopeTableProps {
  baseAmount: number;
  extraRevisionFee: number;
  agreementVersion: number;
  clientConfirmedAt?: string | null;
  deliverables: string[];
  outOfScope: string[];
  approvedAddons?: ApprovedAddonItem[];
  pendingQuotes?: PendingQuoteItem[];
  approvingQuoteId?: string | null;
  onApprovePendingQuote?: (addonToken: string, id: string) => void;
  onAddServiceClick?: () => void;
  addServiceLabel?: string;
}

export default function IgnitionScopeTable({
  baseAmount,
  extraRevisionFee,
  agreementVersion,
  clientConfirmedAt,
  deliverables,
  outOfScope,
  approvedAddons = [],
  pendingQuotes = [],
  approvingQuoteId = null,
  onApprovePendingQuote,
  onAddServiceClick,
  addServiceLabel = 'Thêm hạng mục',
}: IgnitionScopeTableProps) {
  const baseItems = deliverables.filter(
    (item) => !item.startsWith('[Hợp đồng v') && !item.startsWith('[Phụ lục]'),
  );
  const effectiveBaseItems =
    baseItems.length > 0
      ? baseItems
      : ['Hoàn thiện sản phẩm đúng yêu cầu thỏa thuận'];

  const badges = resolveIgnitionScopeBadges(
    { agreementVersion, clientConfirmedAt },
    pendingQuotes.length,
  );
  const badgeIcons = [Edit3, CheckCircle2, BellRing];
  const hasAddendums = approvedAddons.length > 0 || pendingQuotes.length > 0;

  return (
    <div className="mt-7 border-t border-lp-line pt-6">
      {/* Dashboard-Matched Section Header + Clean Slate/Blue Chips (Zero Purple) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.06em] text-[#0F172A] dark:text-[#F1F5F9]">
            2. HẠNG MỤC BÀN GIAO &amp; PHỤ LỤC PHẠM VI
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {badges.map((b, idx) => {
              const Icon = badgeIcons[idx] || Sparkles;
              return (
                <span
                  key={b.key}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#334155] dark:border-[#252C40] dark:bg-[#161B28] dark:text-[#CBD5E1]"
                >
                  <Icon className="h-3 w-3 text-[#2563EB] dark:text-[#60A5FA]" />
                  <span>{b.label}</span>
                </span>
              );
            })}
          </div>
        </div>

        {onAddServiceClick && (
          <button
            type="button"
            onClick={onAddServiceClick}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#1D4ED8] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{addServiceLabel.replace(/^\+\s*/, '')}</span>
          </button>
        )}
      </div>

      {/* Airy Flat Hairline Deliverables Table */}
      <div className="mt-4 border-y border-lp-line">
        <div className="grid grid-cols-[1fr_auto] gap-3 border-b border-lp-line py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#64748B] dark:text-[#94A3B8] sm:grid-cols-[1fr_auto_auto] sm:gap-4">
          <span>HẠNG MỤC CÔNG VIỆC</span>
          <span className="hidden sm:inline">PHẠM VI</span>
          <span className="text-right">GIÁ TRỊ</span>
        </div>

        <div className="divide-y divide-lp-line">
          {effectiveBaseItems.map((item, idx) => (
            <div
              key={idx}
              className="grid grid-cols-[1fr_auto] items-center gap-3 py-3.5 text-xs sm:grid-cols-[1fr_auto_auto] sm:gap-4 sm:text-[13px]"
            >
              <span className="min-w-0 font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                {item}
              </span>
              <span className="hidden whitespace-nowrap text-xs text-[#64748B] dark:text-[#94A3B8] sm:inline">
                Gói gốc v1.0
              </span>
              <span className="shrink-0 whitespace-nowrap text-right font-mono font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                {idx === 0 ? formatVnd(baseAmount) : 'Đã bao gồm'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Dashboard-Style Ocean-Blue Addendum Panel (Zero Purple/Indigo) */}
      {hasAddendums && (
        <div className="mt-4 rounded-xl border border-[#DBEAFE] bg-[#F8FAFC] p-4 dark:border-[#1E3A8A]/65 dark:bg-[#121724]">
          <p className="mb-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#2563EB] dark:text-[#60A5FA]">
            PHỤ LỤC PHÁT SINH · ĐỒNG BỘ HỢP ĐỒNG V{agreementVersion}.0
          </p>

          <div className="space-y-2">
            {approvedAddons.map((addon) => (
              <div
                key={addon.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white px-4 py-3 text-xs dark:border-[#23293D] dark:bg-[#0D1018]"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    {addon.summary}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    Phụ lục HĐ v{addon.approvedContractVersion || agreementVersion}.0 · Đã cộng tự động
                  </p>
                </div>
                <span className="shrink-0 whitespace-nowrap font-mono text-xs font-bold text-[#15803D] dark:text-[#34D399]">
                  +{formatVnd(addon.fee)}
                </span>
              </div>
            ))}

            {pendingQuotes.map((q) => {
              const busy = approvingQuoteId === q.id;
              return (
                <div
                  key={q.id}
                  className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-[#BFDBFE] bg-white px-4 py-3 text-xs dark:border-[#1E3A8A] dark:bg-[#0D1018]"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      {q.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#2563EB] dark:text-[#60A5FA]">
                      Báo giá chờ duyệt ·{' '}
                      <span className="whitespace-nowrap font-mono font-semibold">
                        +{formatVnd(q.fee)}
                      </span>
                      {q.addedDeadlineDays ? ` · +${q.addedDeadlineDays} ngày` : ''}
                    </p>
                  </div>

                  {onApprovePendingQuote ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onApprovePendingQuote(q.addonToken, q.id)}
                      className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#15803D] disabled:opacity-50"
                    >
                      {busy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      <span>Đồng ý (+{formatVnd(q.fee)})</span>
                    </button>
                  ) : (
                    <span className="shrink-0 whitespace-nowrap font-mono text-xs font-bold text-[#D97706] dark:text-[#FBBF24]">
                      Chờ khách duyệt · +{formatVnd(q.fee)}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Out-Of-Scope List */}
      {outOfScope.length > 0 && (
        <div className="mt-5 text-xs">
          <p className="font-semibold text-[#334155] dark:text-[#CBD5E1]">
            Phạm vi không bao gồm (Phụ phí sửa vượt lượt:{' '}
            <span className="whitespace-nowrap font-mono text-[#0F172A] dark:text-[#F1F5F9]">
              +{formatVnd(extraRevisionFee)}/lần
            </span>
            ):
          </p>
          <ul className="mt-1.5 space-y-1.5 text-[#64748B] dark:text-[#94A3B8]">
            {outOfScope.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#94A3B8]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
