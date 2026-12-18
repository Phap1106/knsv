'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  ChevronDown,
  Loader2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { formatDateShort, formatVnd } from '@/lib/format';
import { computeDealFinancials } from '@/lib/deal-ui.util';
import { UserTrustProfile } from '@/lib/types';
import {
  BonsaiHighlightVar,
  BonsaiOverviewRow,
} from './BonsaiHighlightVar';
import IgnitionScopeTable, {
  ApprovedAddonItem,
  PendingQuoteItem,
} from './IgnitionScopeTable';

export interface DealSheetData {
  roomCode?: string;
  title: string;
  clientName: string;
  brandName?: string;
  deliverables: string[];
  outOfScope: string[];
  approvedAddons?: ApprovedAddonItem[];
  pendingQuotes?: PendingQuoteItem[];
  maxFreeRevisions: number;
  usedRevisions?: number;
  extraRevisionFee: number;
  baseAmount: number;
  extraAmount?: number;
  depositAmount?: number;
  paidAmount?: number;
  deadlineDays: number;
  maxParticipants?: number;
  activeParticipants?: number;
  dealStatus?: string;
  agreementVersion?: number;
  agreementHash?: string | null;
  clientConfirmedAt?: string | null;
  ownerTrust?: UserTrustProfile;
}

interface DealSheetProps {
  deal: DealSheetData;
  confirmingDeal?: boolean;
  approvingQuoteId?: string | null;
  onConfirmAgreement?: () => void;
  onApprovePendingQuote?: (addonToken: string, id: string) => void;
  onAddServiceClick?: () => void;
  addServiceLabel?: string;
  children?: React.ReactNode;
}

export default function DealSheet({
  deal,
  confirmingDeal = false,
  approvingQuoteId = null,
  onConfirmAgreement,
  onApprovePendingQuote,
  onAddServiceClick,
  addServiceLabel,
  children,
}: DealSheetProps) {
  const [mobileClausesOpen, setMobileClausesOpen] = useState(false);
  const version = deal.agreementVersion || 1;
  const fin = computeDealFinancials(deal);
  const studioName = deal.brandName || 'Đơn vị thực hiện PactVault';
  const clientName = deal.clientName || 'Khách hàng';

  return (
    <div id="pactvault-agreement-sheet" className="min-w-0">
      {/* Dashboard-Matched Clean Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-lp-line pb-3 text-xs">
        <div className="flex min-w-0 items-center gap-1.5 text-[#64748B] dark:text-[#94A3B8]">
          <span>Hợp đồng</span>
          <span>/</span>
          <strong className="font-mono text-[#0F172A] dark:text-[#F5F6FA]">
            #{deal.roomCode || 'NEW'}
          </strong>
          <span>/</span>
          <span className="truncate font-semibold text-[#0F172A] dark:text-[#F5F6FA]">
            Phiên bản v{version}.0
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="hidden items-center gap-1 text-[11.5px] font-medium text-[#64748B] dark:text-[#94A3B8] sm:inline-flex">
            <Sparkles className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
            <span>@bot Bảo vệ phạm vi</span>
          </span>

          {deal.clientConfirmedAt ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BBF7D0] bg-[#ECFDF3] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#15803D] dark:border-[#10B981]/30 dark:bg-[#10B981]/15 dark:text-[#34D399]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Đã ký niêm phong</span>
            </span>
          ) : onConfirmAgreement ? (
            <button
              type="button"
              onClick={onConfirmAgreement}
              disabled={confirmingDeal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              {confirmingDeal ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5" />
              )}
              <span>Ký xác nhận hợp đồng</span>
            </button>
          ) : (
            <span className="text-[11.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
              • Chờ khách ký
            </span>
          )}
        </div>
      </div>

      {/* Main Document Canvas Unified with Dashboard Font */}
      <div className="pt-5 sm:pt-7">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#64748B] dark:text-[#94A3B8]">
            {studioName}
          </p>

          <h2 className="mt-1.5 text-xl font-bold tracking-tight text-[#0F172A] dark:text-[#F5F6FA] sm:text-[24px]">
            {deal.title || 'Thỏa Thuận Cung Cấp Dịch Vụ'}
          </h2>

          {deal.ownerTrust && (
            <div className="mt-2">
              {deal.ownerTrust.openDisputesCount > 0 ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#B91C1C]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Đang có {deal.ownerTrust.openDisputesCount} khiếu nại mở
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs text-[#475467]">
                  <Award className="h-3.5 w-3.5 text-[#18B418]" />
                  <span>
                    Uy tín thực thi: <strong>{deal.ownerTrust.completedDealsCount}</strong> dự án hoàn tất · 0 khiếu nại
                  </span>
                </span>
              )}
            </div>
          )}
        </div>

        {/* Mobile Progressive Disclosure Trigger for Legal Prose Clauses */}
        <div className="mt-4 sm:hidden">
          <button
            type="button"
            onClick={() => setMobileClausesOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full bg-lp-subtle px-3.5 py-1.5 text-xs font-semibold text-lp-body ring-1 ring-lp-line transition hover:text-lp-ink"
          >
            <span>
              {mobileClausesOpen
                ? 'Thu gọn lời văn pháp lý chi tiết'
                : 'Đọc lời văn điều khoản pháp lý chi tiết'}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${
                mobileClausesOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>

        {/* Contract Clauses in Dashboard Sans Font with High Dark-Mode Readability */}
        <div
          className={`${
            mobileClausesOpen ? 'block' : 'hidden sm:block'
          } mt-6 space-y-4 border-t border-lp-line pt-6 text-[13.5px] leading-[1.75] text-[#334155] dark:text-[#CBD5E1]`}
        >
          <p>
            Bản thỏa thuận điện tử này được xác lập giữa{' '}
            <BonsaiHighlightVar>{clientName}</BonsaiHighlightVar> (sau đây gọi là{' '}
            <em>&ldquo;Khách hàng&rdquo;</em>) và{' '}
            <BonsaiHighlightVar>{studioName}</BonsaiHighlightVar> (sau đây gọi là{' '}
            <em>&ldquo;Đơn vị thực hiện&rdquo;</em>).{' '}
            {deal.clientConfirmedAt ? (
              <span>
                Hợp đồng đã có hiệu lực từ ngày{' '}
                <BonsaiHighlightVar>
                  {formatDateShort(deal.clientConfirmedAt)}
                </BonsaiHighlightVar>
                .
              </span>
            ) : (
              <span className="italic text-[#667085]">
                [Hiệu lực ngay khi hai bên xác nhận điện tử].
              </span>
            )}
          </p>

          <div>
            <p className="font-sans text-xs font-bold uppercase tracking-wider text-[#111318]">
              1. TIẾN ĐỘ BÀN GIAO, CHỈNH SỬA &amp; THANH TOÁN
            </p>
            <div className="mt-2.5 space-y-3">
              <p>
                <strong>1.1 Thời hạn &amp; Lượt sửa:</strong> Đơn vị thực hiện cam kết bàn giao sản phẩm trong thời gian{' '}
                <BonsaiHighlightVar>
                  {deal.deadlineDays} ngày làm việc
                </BonsaiHighlightVar>
                , hỗ trợ tối đa{' '}
                <BonsaiHighlightVar>
                  {fin.maxFreeRevisions} lượt chỉnh sửa miễn phí
                </BonsaiHighlightVar>{' '}
                (hiện đã dùng{' '}
                <span className="font-mono font-semibold">
                  {fin.usedRevisions}/{fin.maxFreeRevisions}
                </span>
                ; phụ phí vượt lượt{' '}
                <BonsaiHighlightVar mono>
                  +{formatVnd(deal.extraRevisionFee)}/lần
                </BonsaiHighlightVar>
                ). Nếu sản phẩm giao sai cam kết gốc, khách hàng được yêu cầu sửa lại hoàn toàn không mất lượt sửa miễn phí.
              </p>

              <p>
                <strong>1.2 Giá trị &amp; Mở khóa tệp gốc:</strong> Tổng giá trị hợp đồng hiện hành là{' '}
                <BonsaiHighlightVar mono>
                  {formatVnd(fin.totalAmount)}
                </BonsaiHighlightVar>{' '}
                (bao gồm gói gốc{' '}
                <BonsaiHighlightVar mono>
                  {formatVnd(fin.baseAmount)}
                </BonsaiHighlightVar>
                {fin.extraAmount > 0 ? (
                  <>
                    {' '}
                    và phụ lục mở rộng{' '}
                    <BonsaiHighlightVar mono>
                      +{formatVnd(fin.extraAmount)}
                    </BonsaiHighlightVar>
                  </>
                ) : null}
                {fin.depositAmount > 0 ? (
                  <>
                    ; mức tạm ứng cọc đề xuất{' '}
                    <BonsaiHighlightVar mono>
                      {formatVnd(fin.depositAmount)}
                    </BonsaiHighlightVar>
                  </>
                ) : null}
                ). Toàn bộ tệp gốc chất lượng cao nhất được mở khóa tự động ngay khi tất toán đủ số dư còn lại.
              </p>
            </div>
          </div>
        </div>

        {/* Ignition Structured Scope & Editable Addendums Table (Airy Flat Hairline Layout) */}
        <IgnitionScopeTable
          baseAmount={fin.baseAmount}
          extraRevisionFee={deal.extraRevisionFee}
          agreementVersion={version}
          clientConfirmedAt={deal.clientConfirmedAt}
          deliverables={deal.deliverables || []}
          outOfScope={deal.outOfScope || []}
          approvedAddons={deal.approvedAddons}
          pendingQuotes={deal.pendingQuotes}
          approvingQuoteId={approvingQuoteId}
          onApprovePendingQuote={onApprovePendingQuote}
          onAddServiceClick={onAddServiceClick}
          addServiceLabel={addServiceLabel}
        />

        {/* Open Hairline Cryptographic Seal Strip (Zero Nested Box Border) */}
        <div className="mt-7 grid gap-x-8 gap-y-1 border-t border-[#EAECF0] pt-5 sm:grid-cols-2">
          <BonsaiOverviewRow
            label="Trạng thái văn bản"
            value={
              deal.clientConfirmedAt
                ? '• Đã ký & Niêm phong'
                : '• Bản dự thảo chờ ký'
            }
          />
          <BonsaiOverviewRow
            label="Chữ ký số SHA-256"
            mono
            value={
              deal.agreementHash
                ? `${deal.agreementHash.slice(0, 16).toUpperCase()}...`
                : 'Chờ xác lập'
            }
          />
          <BonsaiOverviewRow
            label="Phiên bản hiện hành"
            mono
            value={`Hợp đồng v${version}.0`}
          />
          {deal.maxParticipants !== undefined && (
            <BonsaiOverviewRow
              label="Giới hạn bảo mật phòng"
              mono
              value={`${deal.activeParticipants ?? 0}/${deal.maxParticipants} thiết bị`}
            />
          )}
        </div>

        {children && (
          <div className="mt-8 border-t border-[#EAECF0] pt-7">{children}</div>
        )}
      </div>
    </div>
  );
}
