'use client';

import React from 'react';
import {
  Check,
  CheckCircle2,
  Download,
  FileCheck2,
  Heart,
  ScanFace,
  Search,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import type { LandingLocale } from './i18n/types';

interface ClientScreenProps {
  stepIndex: number;
  locale: LandingLocale;
}

function MiniVietQrMatrix() {
  const cells = [
    1, 1, 1, 0, 1, 0, 1, 1, 1,
    1, 0, 1, 1, 0, 1, 1, 0, 1,
    1, 1, 1, 0, 1, 1, 1, 1, 1,
    0, 1, 0, 1, 1, 0, 0, 1, 0,
    1, 0, 1, 1, 1, 1, 1, 0, 1,
    0, 1, 1, 0, 1, 0, 1, 1, 0,
    1, 1, 1, 0, 0, 1, 1, 0, 1,
    1, 0, 1, 1, 1, 0, 0, 1, 1,
    1, 1, 1, 0, 1, 1, 1, 0, 1,
  ];
  return (
    <div className="grid h-[68px] w-[68px] shrink-0 grid-cols-9 gap-[1.5px] rounded-xl bg-white p-1.5 ring-1 ring-black/10">
      {cells.map((filled, idx) => (
        <span
          key={idx}
          className={`rounded-[1px] ${
            filled ? 'bg-[#111318]' : 'bg-transparent'
          }`}
        />
      ))}
    </div>
  );
}

/**
 * Tall 19.5:9 Customer iPhone 18 Pro screen content (Steps 01 - 04).
 */
export default function IosDualPhoneClientScreen({
  stepIndex,
  locale,
}: ClientScreenProps) {
  const isVi = locale === 'vi';

  if (stepIndex === 0) {
    return (
      <div className="flex flex-col gap-2.5">
        {/* Studio Cover Banner */}
        <div className="overflow-hidden rounded-2xl bg-white p-2 shadow-sm ring-1 ring-black/[0.06] dark:bg-[#171B29] dark:ring-white/10">
          <div className="relative h-[86px] w-full overflow-hidden rounded-xl">
            <img
              src="/landing/demo-lookbook-sample.jpg"
              alt=""
              className="h-full w-full object-cover"
            />
            <span className="absolute left-2 top-2 rounded-full bg-black/65 px-2 py-0.5 text-[8.5px] font-bold text-white backdrop-blur-sm">
              {isVi ? 'Phòng #928827' : 'Room #928827'}
            </span>
          </div>
          <div className="mt-2 px-0.5">
            <p className="truncate text-[11px] font-bold text-[#111318] dark:text-[#F5F6FA]">
              Minh Creative Studio
            </p>
            <p className="truncate text-[9px] text-[#667085] dark:text-[#94A3B8]">
              {isVi ? '03 TVC TikTok 4K · Mở thẳng bằng Link' : '03 TikTok 4K Ads · Instant Safari Link'}
            </p>
          </div>
        </div>

        {/* 4-digit PIN + Face ID Passkey */}
        <div className="rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-black/[0.06] dark:bg-[#171B29] dark:ring-white/10">
          <div className="flex items-center justify-between">
            <span className="text-[9.5px] font-bold text-[#111318] dark:text-[#F5F6FA]">
              {isVi ? 'Mã PIN Khách hàng' : 'Client 4-Digit PIN'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF3] px-1.5 py-0.5 text-[8.5px] font-semibold text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300">
              <ScanFace className="h-2.5 w-2.5" />
              <span>Face ID</span>
            </span>
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {['8', '3', '8', '5'].map((digit, i) => (
              <div
                key={i}
                className="flex h-8 items-center justify-center rounded-xl bg-[#F4F6FA] font-mono text-xs font-bold text-[#111318] ring-1 ring-[#0071E3]/30 dark:bg-[#0F131F] dark:text-white"
              >
                {digit}
              </div>
            ))}
          </div>
        </div>

        {/* @bot Instant Greeting */}
        <div className="rounded-2xl bg-[#EFF6FF] p-2.5 ring-1 ring-[#0071E3]/20 dark:bg-[#172554]/40 dark:ring-[#3B82F6]/30">
          <div className="flex items-start gap-2">
            <img
              src="/icon_bot/smiling-emoji-svgrepo-com.svg"
              alt=""
              className="mt-0.5 h-4 w-4 shrink-0 dark:invert"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <span className="text-[9.5px] font-bold text-[#111318] dark:text-[#F5F6FA]">
                  PactVault @bot
                </span>
                <span className="rounded bg-[#16A34A] px-1 py-[0.5px] text-[7.5px] font-bold text-white">
                  ✓ AI
                </span>
              </div>
              <p className="mt-0.5 text-[9.5px] leading-snug text-[#344054] dark:text-[#CBD5E1]">
                {isVi
                  ? 'Chào Chị Hương! HĐ v2.0 & 03 bản xem trước 4K đã sẵn sàng nghiệm thu.'
                  : 'Welcome back! Contract v2.0 & 03 4K previews are ready for review.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (stepIndex === 1) {
    return (
      <div className="flex flex-col gap-2.5">
        {/* SHA-256 Highlighted Contract */}
        <div className="rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-black/[0.06] dark:bg-[#171B29] dark:ring-white/10">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase text-[#0071E3]">
              <FileCheck2 className="h-3 w-3" />
              <span>{isVi ? 'Hợp đồng v2.0' : 'Contract v2.0'}</span>
            </span>
            <span className="rounded-full bg-[#ECFDF3] px-1.5 py-0.5 font-mono text-[8px] font-semibold text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300">
              SHA-256
            </span>
          </div>

          <p className="mt-1.5 text-[11px] font-bold leading-snug text-[#111318] dark:text-[#F5F6FA]">
            {isVi
              ? 'Sản xuất 03 TVC TikTok 60s + 02 Reels'
              : '03 TikTok 60s Ads + 02 Reels Cutdowns'}
          </p>

          <div className="mt-2 flex flex-wrap gap-1">
            <span className="rounded-md bg-[#FEF3C7] px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[#92400E] dark:bg-amber-500/20 dark:text-amber-200">
              2.950.000 ₫
            </span>
            <span className="rounded-md bg-[#FEF3C7] px-1.5 py-0.5 text-[9px] font-semibold text-[#92400E] dark:bg-amber-500/20 dark:text-amber-200">
              {isVi ? '05 ngày' : '05 days'}
            </span>
            <span className="rounded-md bg-[#EFF6FF] px-1.5 py-0.5 text-[9px] font-semibold text-[#0071E3] dark:bg-blue-500/20 dark:text-blue-300">
              {isVi ? '03 lượt sửa free' : '03 free edits'}
            </span>
          </div>

          <div className="mt-2 space-y-1 border-t border-[#F1F5F9] pt-2 text-[9px] text-[#667085] dark:border-[#252B40] dark:text-[#94A3B8]">
            <p>
              {isVi
                ? '• Gói gốc 2.500.000 ₫ + Phụ lục @bot 450.000 ₫'
                : '• Base 2.5M ₫ + @bot Addendum 450K ₫'}
            </p>
            <p>
              {isVi
                ? '• Tự mở khóa tệp gốc 4K ngay khi tất toán QR'
                : '• Auto-unlocks 4K originals upon QR payment'}
            </p>
          </div>
        </div>

        {/* e-Signature Pad + 1-Tap Sign */}
        <div className="rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-black/[0.06] dark:bg-[#171B29] dark:ring-white/10">
          <div className="flex items-center justify-between rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-2 dark:border-[#2A314A] dark:bg-[#0F131F]">
            <div>
              <p className="text-[8.5px] text-[#667085] dark:text-[#94A3B8]">
                {isVi ? 'Chữ ký điện tử khách hàng' : 'Client e-Signature'}
              </p>
              <p className="text-[11px] font-bold italic text-[#111318] dark:text-[#F5F6FA]">
                Hương Nguyễn ✓
              </p>
            </div>
            <ShieldCheck className="h-4 w-4 text-[#34C759]" />
          </div>

          <div className="mt-2 flex items-center justify-center gap-1 rounded-xl bg-[#0071E3] py-2 text-[10px] font-semibold text-white shadow-sm">
            <Check className="h-3 w-3" strokeWidth={2.8} />
            <span>{isVi ? 'Ký xác nhận trong 5 giây' : 'Sign & Seal in 5 Seconds'}</span>
          </div>
        </div>
      </div>
    );
  }

  if (stepIndex === 2) {
    return (
      <div className="flex flex-col gap-2.5">
        {/* Tall 1:1 Studio Photo Proofing Stage */}
        <div className="overflow-hidden rounded-2xl bg-white p-2 shadow-sm ring-1 ring-black/[0.06] dark:bg-[#171B29] dark:ring-white/10">
          <div className="relative h-[162px] w-full overflow-hidden rounded-xl bg-[#E5E7EB]">
            <img
              src="/landing/demo-lookbook-sample.jpg"
              alt={isVi ? 'Soi nét sản phẩm 1:1' : '1:1 Sharpness Proofing'}
              className="h-full w-full object-cover"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <span className="-rotate-12 select-none font-mono text-[9px] font-bold tracking-[0.2em] text-white/60 drop-shadow-sm">
                PACTVAULT PREVIEW
              </span>
            </div>

            <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/75 px-2 py-0.5 text-[8.5px] font-semibold text-white backdrop-blur-sm">
              <Search className="h-2.5 w-2.5 text-[#60A5FA]" />
              <span>{isVi ? 'Soi nét 1:1: BẬT' : '1:1 Loupe: ON'}</span>
            </span>

            <span className="absolute right-2 top-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/92 text-[#0071E3] shadow-sm">
              <Heart className="h-2.5 w-2.5 fill-[#0071E3]" />
            </span>

            {/* Optical 1:1 Unwatermarked Magnifier Ring */}
            <div className="absolute bottom-2.5 right-3.5 h-16 w-16 overflow-hidden rounded-full ring-2 ring-white shadow-xl">
              <img
                src="/landing/demo-lookbook-sample.jpg"
                alt=""
                className="h-full w-full scale-[2.45] object-cover object-[64%_58%]"
              />
            </div>
          </div>

          <div className="mt-1.5 flex items-center justify-between px-0.5">
            <span className="truncate text-[9.5px] font-bold text-[#111318] dark:text-[#F5F6FA]">
              Lookbook_Master_4K.jpg
            </span>
            <span className="shrink-0 font-mono text-[8.5px] font-bold text-[#16A34A]">
              3840×2160
            </span>
          </div>
        </div>

        {/* .ZIP Integrity Verification + Approve */}
        <div className="rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-black/[0.06] dark:bg-[#171B29] dark:ring-white/10">
          <div className="flex items-center justify-between gap-1">
            <p className="truncate text-[10px] font-bold text-[#111318] dark:text-[#F5F6FA]">
              {isVi ? 'Kiểm định gói .ZIP thật' : '.ZIP Archive Verified'}
            </p>
            <span className="shrink-0 rounded-full bg-[#ECFDF3] px-1.5 py-0.5 text-[8.5px] font-bold text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300">
              100% Safe
            </span>
          </div>
          <p className="mt-0.5 text-[8.5px] text-[#667085] dark:text-[#94A3B8]">
            {isVi ? '12 tệp thật · Báo lỗi sai brief không mất lượt sửa' : '12 real files · Defect reports cost 0 edits'}
          </p>
          <div className="mt-2 rounded-xl bg-[#0071E3] py-1.5 text-center text-[9.5px] font-semibold text-white">
            {isVi ? 'Nghiệm thu đạt & Mở VietQR' : 'Approve & Reveal VietQR'}
          </div>
        </div>
      </div>
    );
  }

  // Step 04: Scan VietQR & Instant Download
  return (
    <div className="flex flex-col gap-2.5">
      <div className="rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-black/[0.06] dark:bg-[#171B29] dark:ring-white/10">
        <div className="flex items-center gap-2">
          <MiniVietQrMatrix />
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF3] px-1.5 py-0.5 text-[8.5px] font-bold text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300">
              <CheckCircle2 className="h-2.5 w-2.5" />
              <span>{isVi ? 'Đã thanh toán · 3s' : 'Paid · 3s Unlock'}</span>
            </span>
            <p className="mt-1 font-mono text-[12.5px] font-bold text-[#111318] dark:text-[#F5F6FA]">
              2.950.000 ₫
            </p>
            <p className="truncate text-[8.5px] text-[#667085] dark:text-[#94A3B8]">
              VietQR · PV928827 · 0% Fee
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-black/[0.06] dark:bg-[#171B29] dark:ring-white/10">
        <div className="flex items-center justify-between text-[9.5px]">
          <span className="inline-flex items-center gap-1 font-bold text-[#15803D] dark:text-emerald-400">
            <Unlock className="h-3 w-3" />
            <span>{isVi ? 'Két tệp gốc đã mở khóa' : 'Originals Unlocked'}</span>
          </span>
          <span className="font-mono text-[8.5px] text-[#667085]">598 MB</span>
        </div>

        <div className="mt-2 space-y-1.5 text-[9px] text-[#344054] dark:text-[#CBD5E1]">
          <div className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-2 py-1.5 dark:bg-[#0F131F]">
            <span className="truncate font-medium">03_TikTok_4K_Master.zip</span>
            <Check className="h-3 w-3 shrink-0 text-[#34C759]" />
          </div>
          <div className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-2 py-1.5 dark:bg-[#0F131F]">
            <span className="truncate font-medium">Lookbook_RAW_NoMark.zip</span>
            <Check className="h-3 w-3 shrink-0 text-[#34C759]" />
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-center gap-1.5 rounded-xl bg-[#0071E3] py-2 text-[10px] font-semibold text-white shadow-sm">
          <Download className="h-3 w-3" />
          <span>{isVi ? 'Tải trọn bộ tệp gốc ngay' : 'Download All Originals'}</span>
        </div>
      </div>
    </div>
  );
}
