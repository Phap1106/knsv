'use client';

import React from 'react';
import { AlertTriangle, Award, ShieldCheck } from 'lucide-react';
import { formatDateShort, formatVnd } from '@/lib/format';
import { UserTrustProfile } from '@/lib/types';

export interface DealSheetData {
  roomCode?: string;
  title: string;
  clientName: string;
  brandName?: string;
  deliverables: string[];
  outOfScope: string[];
  approvedAddons?: {
    id: string;
    summary: string;
    fee: number;
    approvedContractVersion?: number | null;
  }[];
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

export default function DealSheet({
  deal,
  children,
}: {
  deal: DealSheetData;
  children?: React.ReactNode;
}) {
  const deliverables =
    deal.deliverables && deal.deliverables.length > 0
      ? deal.deliverables
      : ['Hoàn thiện sản phẩm đúng yêu cầu thỏa thuận'];
  const version = deal.agreementVersion || 1;

  return (
    <div className="paper-card rounded-xl bg-white px-6 py-8 sm:px-10 sm:py-10">
      {/* Top Seal & Contract Version Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {deal.clientConfirmedAt ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF3] px-2.5 py-1 text-[11.5px] font-semibold text-[#15803D]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Đã niêm phong SHA-256
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-[#F2F4F7] px-2.5 py-1 text-[11.5px] font-medium text-[#475467]">
              Bản thỏa thuận chờ xác nhận
            </span>
          )}

          <span
            className={`inline-flex items-center rounded-full px-2.5 py-1 font-mono text-[11.5px] font-bold ${
              version > 1
                ? 'bg-[#F4F3FF] text-[#5925DC]'
                : 'bg-[#F2F4F7] text-[#344054]'
            }`}
          >
            Hợp đồng v{version}.0
          </span>
        </div>

        <div className="text-right uppercase tracking-wider text-[#667085]">
          PHÒNG #{' '}
          <strong className="font-mono font-bold text-[#111318]">
            {deal.roomCode || 'MỚI'}
          </strong>
        </div>
      </div>

      {/* Centered Document Title */}
      <h2 className="mt-6 mb-7 text-center text-xl font-bold tracking-tight text-[#111318] sm:text-[23px]">
        {deal.title || 'Bản Thỏa Thuận Dịch Vụ'}
      </h2>

      {/* Two-Column Metadata Block */}
      <div className="grid grid-cols-1 gap-6 border-y border-[#F0F2F5] py-7 text-[13.5px] sm:grid-cols-2">
        <div className="space-y-4">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#98A2B3]">
              Đơn vị thực hiện
            </p>
            <p className="mt-1 font-semibold text-[#111318]">
              {deal.brandName || 'Chủ phòng PactVault'}
            </p>
            {deal.ownerTrust && (
              <div className="mt-1">
                {deal.ownerTrust.openDisputesCount > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded bg-[#FEF3F2] px-2 py-0.5 text-[11px] font-medium text-[#B42318]">
                    <AlertTriangle className="h-3 w-3" />
                    Đang có {deal.ownerTrust.openDisputesCount} khiếu nại mở
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded bg-[#F2F4F7] px-2 py-0.5 text-[11px] font-medium text-[#344054]">
                    <Award className="h-3 w-3 text-[#15803D]" />
                    Uy tín: {deal.ownerTrust.completedDealsCount} dự án hoàn tất • 0 khiếu nại
                  </span>
                )}
              </div>
            )}
          </div>

          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#98A2B3]">
              Mã niêm phong điện tử (v{version}.0)
            </p>
            <p className="mt-1 font-mono text-xs text-[#344054]">
              {deal.agreementHash
                ? `SHA256-${deal.agreementHash.slice(0, 14).toUpperCase()}`
                : 'Chưa ký xác nhận'}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#98A2B3]">
              Thời hạn bàn giao
            </p>
            <p className="mt-1 font-medium text-[#111318]">
              {deal.deadlineDays} ngày làm việc
              {deal.clientConfirmedAt
                ? ` (Ký ngày ${formatDateShort(deal.clientConfirmedAt)})`
                : ''}
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#98A2B3]">
              Khách hàng
            </p>
            <p className="mt-1 font-semibold text-[#111318]">
              {deal.clientName || 'Khách hàng'}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#98A2B3]">
              Chỉnh sửa miễn phí
            </p>
            <p className="mt-1 font-medium text-[#111318]">
              Tối đa {deal.maxFreeRevisions} lần{' '}
              {deal.usedRevisions !== undefined && (
                <span className="text-[#667085]">
                  (Đã dùng {deal.usedRevisions}/{deal.maxFreeRevisions})
                </span>
              )}
            </p>
          </div>

          {deal.maxParticipants !== undefined && (
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#98A2B3]">
                Giới hạn bảo mật phòng
              </p>
              <p className="mt-1 font-medium text-[#111318]">
                {deal.activeParticipants ?? 0} / {deal.maxParticipants} người tham gia
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Line Items Table */}
      <div className="pt-7">
        <p className="mb-4 text-[13.5px] font-bold text-[#111318]">
          Chi tiết hạng mục cam kết & phụ lục (Hợp đồng v{version}.0)
        </p>

        <div className="grid grid-cols-[1fr_52px_92px] gap-3 border-b border-[#F0F2F5] pb-2.5 text-[11px] font-medium uppercase tracking-wider text-[#98A2B3] sm:grid-cols-[1fr_60px_110px_120px]">
          <span>Hạng mục</span>
          <span className="text-center">SL</span>
          <span className="hidden sm:block">Phiên bản</span>
          <span className="text-right">Thành tiền</span>
        </div>

        <div className="divide-y divide-[#F5F6F8] text-[13.5px]">
          {deliverables.map((item, idx) => {
            const isUpgradedTask =
              item.startsWith('[Hợp đồng v') || item.startsWith('[Phụ lục]');
            return (
              <div
                key={idx}
                className="grid grid-cols-[1fr_52px_92px] items-start gap-3 py-3.5 sm:grid-cols-[1fr_60px_110px_120px]"
              >
                <div className="text-[#111318]">
                  <p className="font-medium leading-snug">{item}</p>
                </div>
                <span className="text-center font-mono text-xs text-[#475467]">
                  1
                </span>
                <span className="hidden text-xs sm:block">
                  {isUpgradedTask ? (
                    <span className="rounded bg-[#F4F3FF] px-2 py-0.5 font-semibold text-[#5925DC]">
                      Task bổ sung
                    </span>
                  ) : (
                    <span className="text-[#667085]">Gốc v1.0</span>
                  )}
                </span>
                <span className="text-right font-mono text-xs font-semibold text-[#111318]">
                  {idx === 0
                    ? formatVnd(deal.baseAmount)
                    : isUpgradedTask
                    ? 'Theo phụ lục'
                    : 'Bao gồm'}
                </span>
              </div>
            );
          })}

          {(deal.approvedAddons || []).map((addon) => (
            <div
              key={addon.id}
              className="grid grid-cols-[1fr_52px_92px] items-start gap-3 bg-[#F9FAFB]/60 py-3.5 sm:grid-cols-[1fr_60px_110px_120px]"
            >
              <div>
                <p className="font-medium text-[#111318]">{addon.summary}</p>
                <p className="text-xs text-[#667085]">
                  Khoản phí Task bổ sung đã được khách hàng đồng ý
                </p>
              </div>
              <span className="text-center font-mono text-xs text-[#475467]">
                1
              </span>
              <span className="hidden text-xs font-semibold text-[#15803D] sm:block">
                HĐ v{addon.approvedContractVersion || 2}.0
              </span>
              <span className="text-right font-mono text-xs font-semibold text-[#15803D]">
                +{formatVnd(addon.fee)}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-5 rounded-xl bg-[#F9FAFB] p-4 text-xs leading-relaxed text-[#667085]">
          <p className="font-semibold text-[#344054]">
            Lưu ý giới hạn ngoài phạm vi gốc (Phụ phí vượt lượt sửa: +
            {formatVnd(deal.extraRevisionFee)}/lần):
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">
            {(deal.outOfScope || []).map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </div>
      </div>

      {children && (
        <div className="mt-7 border-t border-[#F0F2F5] pt-7">{children}</div>
      )}
    </div>
  );
}
