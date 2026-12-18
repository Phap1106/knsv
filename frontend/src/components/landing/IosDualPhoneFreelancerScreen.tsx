'use client';

import React from 'react';
import {
  CheckCircle2,
  Lock,
  Send,
  Shield,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { LandingLocale } from './i18n/types';

interface FreelancerScreenProps {
  stepIndex: number;
  locale: LandingLocale;
}

/**
 * Tall 19.5:9 Freelancer iPhone 18 Pro companion screen (Steps 01 - 04),
 * synchronized in real time alongside the Customer screen.
 */
export default function IosDualPhoneFreelancerScreen({
  stepIndex,
  locale,
}: FreelancerScreenProps) {
  const isVi = locale === 'vi';

  if (stepIndex === 0) {
    return (
      <div className="flex flex-col gap-2.5">
        <div className="rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-black/[0.06] dark:bg-[#171B29] dark:ring-white/10">
          <span className="text-[8.5px] font-bold uppercase tracking-wider text-[#667085] dark:text-[#94A3B8]">
            {isVi ? '1. Dán tin nhắn Zalo / Messenger' : '1. Paste Client Chat'}
          </span>
          <p className="mt-1.5 rounded-xl bg-[#F4F6FA] p-2 text-[9.5px] leading-snug text-[#344054] dark:bg-[#0F131F] dark:text-[#CBD5E1]">
            {isVi
              ? '“Chị Hương đặt dựng 3 clip TikTok 9:16 giá 2tr4, cọc 30%, giao 3 ngày, sửa free 2 lần nhé”'
              : '“3 vertical TikTok 4K ads for 2.4M VND, 30% deposit, due in 3 days, 2 free edits”'}
          </p>
        </div>

        <div className="rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-[#0071E3]/25 dark:bg-[#171B29]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[9.5px] font-bold text-[#0071E3]">
              <Sparkles className="h-3 w-3" />
              <span>{isVi ? 'AI bóc tách · 2 giây' : 'AI Extracted · 2s'}</span>
            </span>
            <span className="font-mono text-[10.5px] font-bold text-[#111318] dark:text-white">
              2.400.000 ₫
            </span>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-1.5 text-[9px] text-[#344054] dark:text-[#CBD5E1]">
            <div className="rounded-lg bg-[#F8FAFC] px-2 py-1.5 dark:bg-[#0F131F]">
              {isVi ? 'Cọc: 720.000 ₫' : 'Deposit: 720K ₫'}
            </div>
            <div className="rounded-lg bg-[#F8FAFC] px-2 py-1.5 dark:bg-[#0F131F]">
              {isVi ? 'Sửa free: 02 lượt' : 'Free edits: 02'}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-black/[0.06] dark:bg-[#171B29] dark:ring-white/10">
          <div className="flex items-center justify-between text-[9.5px]">
            <span className="font-bold text-[#111318] dark:text-white">
              {isVi ? 'Phòng #928827' : 'Room #928827'}
            </span>
            <span className="rounded-md bg-[#EFF6FF] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#0071E3] dark:bg-blue-500/20 dark:text-blue-300">
              PIN: 8385
            </span>
          </div>
          <div className="mt-2 flex items-center justify-center gap-1 rounded-xl bg-[#111318] py-2 text-[9.5px] font-semibold text-white dark:bg-[#2563EB]">
            <Send className="h-2.5 w-2.5" />
            <span>{isVi ? 'Gửi Link phòng cho Khách →' : 'Share Link with Client →'}</span>
          </div>
        </div>
      </div>
    );
  }

  if (stepIndex === 1) {
    return (
      <div className="flex flex-col gap-2.5">
        <div className="rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-black/[0.06] dark:bg-[#171B29] dark:ring-white/10">
          <span className="text-[8.5px] font-bold uppercase text-[#667085] dark:text-[#94A3B8]">
            {isVi ? 'Khách nhắn phát sinh thêm việc' : 'Client Extra-Scope Chat'}
          </span>
          <p className="mt-1.5 rounded-xl bg-[#EFF6FF] px-2.5 py-2 text-[9.5px] font-medium leading-snug text-[#1E3A8A] dark:bg-[#172554]/50 dark:text-blue-200">
            {isVi
              ? '“@bot cắt thêm giúp chị 02 bản Reels 15s chạy Ads nhé!”'
              : '“@bot could we add 02 extra 15s Reels ad cutdowns?”'}
          </p>
        </div>

        <div className="rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-[#34C759]/30 dark:bg-[#171B29]">
          <div className="flex items-center justify-between">
            <span className="text-[9.5px] font-bold text-[#15803D] dark:text-emerald-400">
              {isVi ? '@bot Tạo Phụ lục v2.0' : '@bot Addendum v2.0'}
            </span>
            <span className="font-mono text-[10.5px] font-bold text-[#15803D] dark:text-emerald-400">
              +450.000 ₫
            </span>
          </div>
          <p className="mt-1 text-[9px] leading-snug text-[#475467] dark:text-[#CBD5E1]">
            {isVi
              ? 'Tự động ghi nhận thành hạng mục bổ sung, bảo vệ chặt chẽ phạm vi hợp đồng.'
              : 'Auto-converted into a billable quote card — clear scope governance.'}
          </p>
          <div className="mt-2 rounded-xl bg-[#16A34A] py-1.5 text-center text-[9.5px] font-semibold text-white">
            {isVi ? 'Đồng bộ sang HĐ Khách →' : 'Sync to Client Contract →'}
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl bg-white px-2.5 py-2 shadow-sm ring-1 ring-black/[0.06] dark:bg-[#171B29] dark:ring-white/10">
          <span className="text-[9px] font-medium text-[#667085] dark:text-[#94A3B8]">
            {isVi ? 'Tổng giá trị HĐ mới' : 'Updated Contract Total'}
          </span>
          <span className="font-mono text-[10.5px] font-bold text-[#111318] dark:text-white">
            2.950.000 ₫
          </span>
        </div>
      </div>
    );
  }

  if (stepIndex === 2) {
    return (
      <div className="flex flex-col gap-2.5">
        <div className="rounded-2xl bg-white p-2 shadow-sm ring-1 ring-black/[0.06] dark:bg-[#171B29] dark:ring-white/10">
          <div className="relative h-[152px] overflow-hidden rounded-xl">
            <img
              src="/landing/demo-lookbook-sample.jpg"
              alt=""
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/35 p-2 text-center">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[9px] font-bold text-[#111318] shadow-sm">
                <Lock className="h-3 w-3 text-[#0071E3]" />
                <span>{isVi ? 'Két Watermark Đã Khóa' : 'Watermark Vault Locked'}</span>
              </span>
              <span className="rounded-full bg-black/65 px-2 py-0.5 font-mono text-[8px] text-white">
                {isVi ? 'Tệp gốc 4K an toàn 100%' : '4K Masters Protected'}
              </span>
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between px-0.5 text-[9px] text-[#475467] dark:text-[#CBD5E1]">
            <span>{isVi ? 'Tự cắt mẫu soi nét 1:1' : 'Auto 1:1 pixel proof'}</span>
            <span className="font-mono font-bold text-[#0071E3]">READY</span>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-black/[0.06] dark:bg-[#171B29] dark:ring-white/10">
          <div className="flex items-center gap-1.5 text-[9.5px] font-bold text-[#111318] dark:text-white">
            <Shield className="h-3.5 w-3.5 text-[#16A34A]" />
            <span>{isVi ? 'Bảo vệ 2 chiều minh bạch' : 'Dual-Safe Protection'}</span>
          </div>
          <p className="mt-1 text-[8.5px] leading-snug text-[#667085] dark:text-[#94A3B8]">
            {isVi
              ? 'Bảo vệ quyền sở hữu tệp gốc trước khi tất toán; khách vẫn kiểm chứng được độ nét 1:1.'
              : 'Protect raw master files prior to settlement while giving clients full 1:1 proof.'}
          </p>
        </div>
      </div>
    );
  }

  // Step 04: Freelancer Bank Webhook & 100% Revenue Kept
  return (
    <div className="flex flex-col gap-2.5">
      <div className="rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-[#34C759]/35 dark:bg-[#171B29]">
        <div className="flex items-start gap-2">
          <img
            src="/icon_bot/laugh-emoji-svgrepo-com.svg"
            alt=""
            className="mt-0.5 h-5 w-5 shrink-0 dark:invert"
          />
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1 text-[8.5px] font-bold uppercase text-[#15803D] dark:text-emerald-400">
              <CheckCircle2 className="h-2.5 w-2.5" />
              <span>SePay Webhook · MBBank</span>
            </span>
            <p className="mt-0.5 font-mono text-[12px] font-bold text-[#111318] dark:text-white">
              +2.950.000 ₫
            </p>
            <p className="text-[8.5px] text-[#667085] dark:text-[#94A3B8]">
              {isVi ? 'Tiền về thẳng STK cá nhân sau 3s' : 'Direct bank payout in 3 seconds'}
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-black/[0.06] dark:bg-[#171B29] dark:ring-white/10">
        <div className="flex items-center justify-between text-[9.5px]">
          <span className="inline-flex items-center gap-1 font-bold text-[#111318] dark:text-white">
            <TrendingUp className="h-3 w-3 text-[#16A34A]" />
            <span>{isVi ? 'Giữ trọn doanh thu' : 'Net Revenue Kept'}</span>
          </span>
          <span className="font-mono font-bold text-[#16A34A]">100%</span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9] dark:bg-[#0F131F]">
          <div className="h-full w-full rounded-full bg-[#34C759]" />
        </div>
        <p className="mt-1.5 text-[8.5px] text-[#667085] dark:text-[#94A3B8]">
          {isVi ? '0% phí hoa hồng dự án · Không giam tiền' : '0% platform commission · Zero escrow hold'}
        </p>
      </div>

      <div className="rounded-2xl bg-[#ECFDF3]/85 px-2.5 py-2 text-center text-[9px] font-bold text-[#15803D] ring-1 ring-[#34C759]/25 dark:bg-emerald-500/15 dark:text-emerald-300">
        {isVi
          ? '✓ Két tệp gốc đã tự động bàn giao cho Khách'
          : '✓ Originals auto-delivered to Client'}
      </div>
    </div>
  );
}
