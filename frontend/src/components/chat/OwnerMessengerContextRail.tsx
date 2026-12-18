'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  Copy,
  ExternalLink,
  FilePlus2,
  FolderOpen,
  Lock,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { buildInviteShareText, formatVnd } from '@/lib/format';

interface OwnerMessengerContextRailProps {
  deal: any;
  onOpenManualTaskModal: () => void;
}

function AccordionSection({
  title,
  badge,
  defaultOpen = false,
  children,
}: {
  title: string;
  badge?: string | number;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-[#EAECF0] dark:border-[#23273A]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-[#F8FAFC] dark:hover:bg-[#151824]"
      >
        <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.06em] text-[#475569] dark:text-[#94A3B8]">
          <span>{title}</span>
          {badge !== undefined && (
            <span className="rounded-full bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#334155] dark:bg-[#1E2436] dark:text-[#CBD5E1]">
              {badge}
            </span>
          )}
        </span>
        {open ? (
          <ChevronDown className="h-3.5 w-3.5 text-[#64748B] dark:text-[#858BA0]" />
        ) : (
          <ChevronLeft className="h-3.5 w-3.5 text-[#64748B] dark:text-[#858BA0]" />
        )}
      </button>
      {open && (
        <div className="px-4 pb-3.5 text-xs text-[#334155] dark:text-[#CBD5E1]">
          {children}
        </div>
      )}
    </div>
  );
}

/** Cột thông tin dự án bên phải đồng bộ tone trắng hệ thống & Dark Mode. */
export default function OwnerMessengerContextRail({
  deal,
  onOpenManualTaskModal,
}: OwnerMessengerContextRailProps) {
  const [copiedMode, setCopiedMode] = useState<'LINK' | 'PIN' | null>(null);

  if (!deal) return null;

  const files = deal.files || [];
  const tasks = deal.taskQueue || [];
  const waitingTasks = tasks.filter((t: any) =>
    ['WAITING_FREELANCER', 'NEGOTIATING', 'CLIENT_REQUESTED'].includes(t.addonStatus),
  );
  const totalAmount = Number(deal.totalAmount || deal.baseAmount || 0);
  const paidAmount = Number(deal.paidAmount || 0);
  const remainingAmount = Math.max(0, totalAmount - paidAmount);

  const handleCopy = (mode: 'LINK' | 'PIN') => {
    navigator.clipboard.writeText(buildInviteShareText(deal, mode));
    setCopiedMode(mode);
    setTimeout(() => setCopiedMode(null), 1600);
  };

  return (
    <aside className="hidden w-[268px] shrink-0 flex-col overflow-y-auto border-l border-[#EAECF0] bg-white dark:border-[#23273A] dark:bg-[#0B0C10] lg:flex">
      <AccordionSection title="INFO · THÔNG TIN PHÒNG" defaultOpen>
        <div className="space-y-2">
          <p className="font-semibold text-[#0F172A] dark:text-[#F5F6FA]">
            {deal.title}
          </p>
          <div className="flex items-center justify-between text-[11.5px]">
            <span className="text-[#64748B] dark:text-[#858BA0]">Mã phòng</span>
            <span className="font-mono font-semibold text-[#0F172A] dark:text-[#F5F6FA]">
              #{deal.roomCode}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11.5px]">
            <span className="text-[#64748B] dark:text-[#858BA0]">PIN khách</span>
            <button
              type="button"
              onClick={() => handleCopy('PIN')}
              className="inline-flex items-center gap-1 font-mono font-semibold text-[#2563EB] hover:underline dark:text-[#60A5FA]"
            >
              <span>{deal.roomPin}</span>
              {copiedMode === 'PIN' ? (
                <Check className="h-3 w-3 text-[#15803D] dark:text-[#4ADE80]" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
            </button>
          </div>
          <div className="flex items-center justify-between text-[11.5px]">
            <span className="text-[#64748B] dark:text-[#858BA0]">Lượt sửa</span>
            <span className="font-mono font-medium">
              {deal.usedRevisions}/{deal.maxFreeRevisions} lần
            </span>
          </div>
          <div className="flex items-center justify-between text-[11.5px]">
            <span className="text-[#64748B] dark:text-[#858BA0]">Trạng thái ký</span>
            <span className="inline-flex items-center gap-1 font-medium text-[#15803D] dark:text-[#4ADE80]">
              <ShieldCheck className="h-3 w-3" />
              {deal.clientConfirmedAt
                ? `Đã ký HĐ v${deal.agreementVersion || 1}.0`
                : 'Chờ ký'}
            </span>
          </div>
        </div>
      </AccordionSection>

      <AccordionSection
        title="NHIỆM VỤ & PHỤ LỤC"
        badge={waitingTasks.length > 0 ? waitingTasks.length : tasks.length}
        defaultOpen={tasks.length > 0}
      >
        <div className="space-y-2">
          {tasks.length === 0 ? (
            <p className="text-[11.5px] text-[#64748B] dark:text-[#858BA0]">
              Chưa có yêu cầu phát sinh nào.
            </p>
          ) : (
            tasks.slice(0, 4).map((t: any) => (
              <div
                key={t.id}
                className="rounded-lg border border-[#EAECF0] bg-[#F8FAFC] p-2 text-[11.5px] dark:border-[#23273A] dark:bg-[#151824]"
              >
                <p className="truncate font-medium text-[#0F172A] dark:text-[#F5F6FA]">
                  {t.addedDeliverable || t.requestedItemSummary}
                </p>
                <p className="mt-0.5 text-[10.5px] text-[#64748B] dark:text-[#858BA0]">
                  {t.suggestedFee > 0 ? `+${formatVnd(t.suggestedFee)}` : 'Chờ báo giá'}
                </p>
              </div>
            ))
          )}
          <button
            type="button"
            onClick={onOpenManualTaskModal}
            className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[11.5px] font-semibold text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB] dark:border-[#2A3045] dark:bg-[#151824] dark:text-[#F5F6FA] dark:hover:border-[#3B82F6] dark:hover:text-[#60A5FA]"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            <span>+ Báo giá Task bổ sung</span>
          </button>
        </div>
      </AccordionSection>

      <AccordionSection title="MEDIA · TỆP BÀN GIAO" badge={files.length}>
        <div className="space-y-1.5">
          {files.length === 0 ? (
            <p className="text-[11.5px] text-[#64748B] dark:text-[#858BA0]">
              Chưa tải tệp lên két.
            </p>
          ) : (
            files.map((f: any) => (
              <div
                key={f.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#EAECF0] bg-[#F8FAFC] px-2.5 py-1.5 text-[11.5px] dark:border-[#23273A] dark:bg-[#151824]"
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" />
                  <span className="truncate text-[#0F172A] dark:text-[#F5F6FA]">
                    {f.fileName}
                  </span>
                </span>
                <Lock className="h-3 w-3 shrink-0 text-[#64748B] dark:text-[#858BA0]" />
              </div>
            ))
          )}
        </div>
      </AccordionSection>

      <AccordionSection title="VIETQR & THANH TOÁN" defaultOpen>
        <div className="space-y-2 text-[11.5px]">
          <div className="flex items-center justify-between">
            <span className="text-[#64748B] dark:text-[#858BA0]">Tổng hợp đồng</span>
            <span className="font-mono font-bold text-[#0F172A] dark:text-[#F5F6FA]">
              {formatVnd(totalAmount)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#64748B] dark:text-[#858BA0]">Đã nhận</span>
            <span className="font-mono font-semibold text-[#15803D] dark:text-[#4ADE80]">
              {formatVnd(paidAmount)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#64748B] dark:text-[#858BA0]">Còn lại</span>
            <span className="font-mono font-semibold text-[#2563EB] dark:text-[#60A5FA]">
              {formatVnd(remainingAmount)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#64748B] dark:text-[#858BA0]">Mã chuyển khoản</span>
            <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#0F172A] dark:text-[#F5F6FA]">
              <QrCode className="h-3 w-3 text-[#2563EB] dark:text-[#60A5FA]" />
              {deal.paymentCode}
            </span>
          </div>
        </div>
      </AccordionSection>

      <AccordionSection title="OPTIONS · TÙY CHỌN">
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => handleCopy('LINK')}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[11.5px] font-semibold text-[#0F172A] hover:bg-[#F8FAFC] dark:border-[#2A3045] dark:bg-[#151824] dark:text-[#F5F6FA] dark:hover:bg-[#1B1F30]"
          >
            {copiedMode === 'LINK' ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#15803D] dark:text-[#4ADE80]" />
                <span>Đã chép Link mời</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#64748B] dark:text-[#858BA0]" />
                <span>Copy Link mời khách</span>
              </>
            )}
          </button>

          <Link
            href={`/dashboard/deals/${deal.id}`}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-[11.5px] font-semibold text-white hover:bg-[#1D4ED8]"
          >
            <span>Mở chi tiết phòng &amp; Két</span>
            <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
      </AccordionSection>
    </aside>
  );
}
