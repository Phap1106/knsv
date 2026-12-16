'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Check,
  KeyRound,
  Lock,
  MessageCircle,
  ShieldCheck,
  Users,
  Zap,
} from 'lucide-react';
import PublicHeader from '@/components/layout/PublicHeader';
import PublicFooter from '@/components/layout/PublicFooter';

const WORKFLOW_STEPS = [
  {
    step: '01',
    icon: Users,
    title: 'Phòng riêng giới hạn người vào',
    desc: 'Bóc tách tin nhắn khách thành Bản Thỏa Thuận rõ ràng. Đặt số người tối đa được vào phòng và mã PIN để chống spam.',
  },
  {
    step: '02',
    icon: MessageCircle,
    title: 'Khung chat Intercom & Phụ lục AI',
    desc: 'Trao đổi trực tiếp qua Messenger nổi gọn gàng. Khi khách nhờ làm thêm ngoài phạm vi, gửi Thẻ Phụ Lục lịch sự ngay trong khung chat.',
  },
  {
    step: '03',
    icon: Lock,
    title: 'Quét VietQR tự mở khóa tệp gốc',
    desc: 'Khách xem bản đóng dấu bảo vệ và thanh toán trực tiếp về tài khoản ngân hàng của bạn để mở khóa tải tệp gốc tức thì.',
  },
];

const PRICING_TIERS = [
  {
    name: 'Starter',
    badge: 'Miễn phí',
    price: '0 đ',
    period: '',
    featured: false,
    cta: 'Dùng miễn phí ngay',
    perks: [
      '02 Phòng giao dịch miễn phí / tài khoản',
      '05 lượt gọi AI bóc tách & đối chiếu phạm vi',
      'Tối đa 05 người tham gia / phòng',
      'Khung chat trực tiếp & đóng dấu bảo vệ tệp',
    ],
  },
  {
    name: 'PactVault Pro',
    badge: 'Khuyên dùng',
    price: '69.000 đ',
    period: ' / 30 ngày',
    featured: true,
    cta: 'Mở tài khoản & nâng cấp',
    perks: [
      'Không giới hạn số Phòng giao dịch',
      'Không giới hạn lượt AI bóc tách & đỡ lời',
      'Tối đa 20 người tham gia / phòng',
      'SePay Webhook mở khóa tệp gốc tự động 24/7',
    ],
  },
  {
    name: 'PactVault Studio',
    badge: 'Đội nhóm',
    price: '199.000 đ',
    period: ' / 30 ngày',
    featured: false,
    cta: 'Chọn gói Studio',
    perks: [
      'Mọi quyền lợi không giới hạn của gói Pro',
      'Mở rộng tối đa 50 người tham gia / phòng',
      'Kiểm soát thiết bị truy cập & thu hồi PIN tức thì',
      'Thương hiệu Studio riêng trên văn bản & dấu bảo vệ',
    ],
  },
];

export default function LandingPage() {
  const router = useRouter();
  const [roomCode, setRoomCode] = useState('');

  const handleQuickEnterLobby = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = roomCode.replace(/[^0-9]/g, '').slice(0, 6);
    router.push(cleaned.length === 6 ? `/room/${cleaned}` : '/room');
  };

  return (
    <div className="min-h-screen bg-[#F8F9FB] text-[#111318]">
      <PublicHeader />

      {/* Clean Intercom-Style Hero + Minimalist Two-Card Specimen */}
      <section className="border-b border-[#EAECF0] bg-white pt-14 pb-20 sm:pt-20 sm:pb-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#EAECF0] bg-[#F8F9FB] px-3.5 py-1 text-xs font-medium text-[#344054]">
              <span className="h-2 w-2 rounded-full bg-[#18B418]" />
              <span>PactVault • Minh bạch thỏa thuận, bàn giao tự động cho Freelancer & Studio</span>
            </div>

            <h1 className="mt-6 text-4xl font-bold leading-[1.14] tracking-tight text-[#111318] sm:text-5xl">
              Giữ trọn thiện cảm với khách hàng, giữ trọn công sức làm nghề.
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#475467]">
              Biến vài dòng tin nhắn yêu cầu thành văn bản thỏa thuận gọn gàng, trò chuyện kèm phụ lục phát sinh lịch sự và tự động mở khóa tệp gốc ngay khi khách quét VietQR.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-[#111318] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#262932]"
              >
                <span>Tạo phòng đầu tiên miễn phí</span>
                <ArrowRight className="h-4 w-4" />
              </Link>

              <form onSubmit={handleQuickEnterLobby} className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={roomCode}
                  onChange={(e) =>
                    setRoomCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))
                  }
                  placeholder="Nhập mã phòng 6 số..."
                  className="w-44 rounded-xl border border-[#D0D5DD] bg-[#F9FAFB] px-3.5 py-3 font-mono text-xs tracking-wider text-[#111318] outline-none placeholder:font-sans placeholder:tracking-normal focus:border-[#111318] focus:bg-white"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D0D5DD] bg-white px-4 py-3 text-xs font-semibold text-[#111318] transition hover:bg-[#F9FAFB]"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>Vào phòng</span>
                </button>
              </form>
            </div>
          </div>

          {/* Clean Two-Column Product Preview (Mirroring Uploaded Reference Layout) */}
          <div className="mt-14 rounded-2xl border border-[#EAECF0] bg-[#F8F9FB] p-5 sm:p-8">
            <div className="grid items-start gap-6 lg:grid-cols-[1.35fr_0.85fr]">
              <div className="paper-card rounded-xl bg-white p-6 sm:p-8">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF3] px-2.5 py-0.5 font-semibold text-[#15803D]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Đã niêm phong SHA-256
                  </span>
                  <span className="font-mono text-[#667085]">
                    PHÒNG # <strong className="text-[#111318]">PL35486</strong>
                  </span>
                </div>
                <h3 className="mt-5 mb-6 text-center text-lg font-bold text-[#111318] sm:text-xl">
                  Dựng TVC Giới Thiệu Bộ Sưu Tập Thu Đông
                </h3>
                <div className="grid grid-cols-2 gap-4 border-y border-[#F0F2F5] py-5 text-xs">
                  <div>
                    <p className="uppercase text-[#98A2B3]">Đơn vị thực hiện</p>
                    <p className="mt-1 font-semibold text-[#111318]">Catalyst Creative Studio</p>
                  </div>
                  <div>
                    <p className="uppercase text-[#98A2B3]">Khách hàng</p>
                    <p className="mt-1 font-semibold text-[#111318]">Thương hiệu Thời trang Mộc</p>
                  </div>
                </div>
                <div className="divide-y divide-[#F5F6F8] pt-4 text-xs">
                  <div className="flex items-center justify-between py-2.5">
                    <span className="font-medium text-[#111318]">01 Video 60s Full HD 9:16 chỉnh màu & phụ đề</span>
                    <span className="font-mono font-semibold text-[#111318]">1.500.000 đ</span>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="font-medium text-[#111318]">Phụ lục: Xuất thêm bản ngang 16:9 màn hình sự kiện</span>
                    <span className="font-mono font-semibold text-[#15803D]">+250.000 đ</span>
                  </div>
                </div>
              </div>

              <div className="paper-card rounded-xl bg-white p-6 text-center sm:p-8">
                <p className="text-xs text-[#667085]">Thanh toán mở khóa tệp gốc</p>
                <p className="mt-1 text-3xl font-bold text-[#111318] tabular-nums">
                  1.750.000 đ
                </p>
                <div className="mt-5 space-y-2 border-t border-[#F0F2F5] pt-4 text-left text-xs">
                  <div className="flex justify-between text-[#475467]">
                    <span>Chi phí gốc</span>
                    <span className="font-mono text-[#111318]">1.500.000 đ</span>
                  </div>
                  <div className="flex justify-between text-[#475467]">
                    <span>Phụ lục phát sinh</span>
                    <span className="font-mono text-[#111318]">250.000 đ</span>
                  </div>
                </div>
                <div className="mt-5 rounded-xl border border-[#E4E7EC] p-4 text-left">
                  <p className="inline-flex items-center gap-1 text-xs font-bold text-[#111318]">
                    <span>Chuyển khoản VietQR</span>
                    <Zap className="h-3.5 w-3.5 text-[#18B418]" />
                  </p>
                  <p className="text-[11px] text-[#667085]">Mở khóa tệp gốc tức thì sau 3 giây</p>
                  <Link
                    href="/register"
                    className="mt-4 flex w-full items-center justify-center rounded-lg bg-[#18B418] py-2.5 text-xs font-semibold text-white transition hover:bg-[#149E14]"
                  >
                    Trải nghiệm tạo phòng ngay
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Workflow Steps */}
      <section className="border-b border-[#EAECF0] py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-6 md:grid-cols-3">
            {WORKFLOW_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="paper-card rounded-xl bg-white p-6">
                  <div className="flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F2F4F7] text-[#111318]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="font-mono text-xs text-[#98A2B3]">{item.step}</span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-[#111318]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#475467]">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Transparent Pricing */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-xl">
            <h2 className="text-2xl font-bold text-[#111318] sm:text-3xl">
              Gói cước đơn giản, không thu hoa hồng dự án.
            </h2>
            <p className="mt-2 text-sm text-[#475467]">
              Dùng miễn phí trên kèo thật, nâng cấp gói tháng qua VietQR khi cần không giới hạn.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {PRICING_TIERS.map((tier) => (
              <div
                key={tier.name}
                className={`flex flex-col justify-between rounded-xl p-6 ${
                  tier.featured
                    ? 'paper-sheet-elevated border-[#111318] ring-1 ring-[#111318]'
                    : 'paper-card'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-[#111318]">
                      {tier.name}
                    </h3>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        tier.featured
                          ? 'bg-[#111318] text-white'
                          : 'bg-[#F2F4F7] text-[#475467]'
                      }`}
                    >
                      {tier.badge}
                    </span>
                  </div>
                  <p className="mt-4 text-3xl font-bold text-[#111318] tabular-nums">
                    {tier.price}
                    {tier.period && (
                      <span className="text-xs font-normal text-[#667085]">
                        {tier.period}
                      </span>
                    )}
                  </p>
                  <ul className="mt-6 space-y-2.5 text-xs text-[#475467]">
                    {tier.perks.map((perk, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#18B418]" />
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href="/register"
                  className={`mt-8 flex w-full items-center justify-center rounded-lg px-4 py-2.5 text-xs font-semibold transition ${
                    tier.featured
                      ? 'bg-[#18B418] text-white hover:bg-[#149E14]'
                      : 'border border-[#D0D5DD] bg-white text-[#111318] hover:bg-[#F9FAFB]'
                  }`}
                >
                  {tier.cta}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
