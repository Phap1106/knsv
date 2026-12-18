'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  SearchCheck,
  Unlock,
} from 'lucide-react';
import { AutoSlideViewport } from './AutoSlideTabBar';
import { HERO_STAGE_TABS, HeroStageKey } from './HoneyBookLandingData';
import { HeroBotContractSlide } from './HeroBotActionElements';
import { HeroBriefExtractorSlide } from './HeroBriefExtractorSlide';
import { useLandingI18n } from './i18n/LandingI18nContext';

const SLIDE_TRACK_STAGES: HeroStageKey[] = [
  ...HERO_STAGE_TABS.map((t) => t.id),
  HERO_STAGE_TABS[0].id,
];

interface HoneyBookHeroInteractivePanelsProps {
  activeStage: HeroStageKey;
  trackIdx: number;
  instantSnap?: boolean;
  briefIdx: number;
  demoPaid: boolean;
  running: boolean;
  stepDurationMs: number;
  stepSeq: number;
  onSelectStage: (stage: HeroStageKey) => void;
  onSelectBrief: (idx: number) => void;
  onToggleDemoPaid: (nextPaid?: boolean) => void;
  onUserInteract?: () => void;
}

export default function HoneyBookHeroInteractivePanels({
  activeStage,
  trackIdx,
  instantSnap = false,
  briefIdx,
  demoPaid,
  running,
  stepDurationMs,
  stepSeq,
  onSelectStage,
  onSelectBrief,
  onToggleDemoPaid,
  onUserInteract,
}: HoneyBookHeroInteractivePanelsProps) {
  const { t: dict } = useLandingI18n();
  const [botTriggered, setBotTriggered] = useState(true);
  const [cropZoomOn, setCropZoomOn] = useState(true);

  const renderStageSlide = (stage: HeroStageKey, isCurrentSlide: boolean) => {
    if (stage === 'pipeline') {
      return (
        <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[1.25fr_0.75fr]">
          <div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-lp-muted">
                  QUẢN LÝ CÔNG VIỆC FREELANCER
                </p>
                <h3 className="mt-1 font-serif text-xl font-semibold text-lp-ink">
                  Tổng quan dòng tiền &amp; tiến độ dự án
                </h3>
              </div>
              <span className="rounded-md bg-lp-success-soft px-2.5 py-1 font-mono text-xs font-semibold text-lp-success">
                Đã thu: 14.700.000 ₫
              </span>
            </div>

            <div className="mt-5 divide-y divide-lp-line border-y border-lp-line text-xs">
              {[
                {
                  client: 'Công ty TNHH Minh Vũ',
                  job: 'Website Thương Mại Điện Tử & UI Kit',
                  ver: 'HĐ v2.0 (+1.5tr phụ lục)',
                  amount: '10.000.000 ₫',
                  status: '• Đang nghiệm thu',
                  cls: 'bg-lp-info-soft text-lp-info',
                },
                {
                  client: 'Anh Minh Hoàng',
                  job: 'Landing Page Mỹ Phẩm Organic Glow',
                  ver: 'HĐ v1.0 · Đã mở khóa file gốc',
                  amount: '6.200.000 ₫',
                  status: '• Đã thu đủ',
                  cls: 'bg-lp-success-soft text-lp-success',
                },
                {
                  client: 'Chị Thảo Nguyên',
                  job: 'Bộ Ảnh Lookbook Thu Đông (18 ảnh RAW)',
                  ver: 'HĐ v1.0 · Khách đã xem 3 lần',
                  amount: '3.200.000 ₫',
                  status: '• Chờ quét QR',
                  cls: 'bg-lp-warn-soft text-lp-warn',
                },
              ].map((row, idx) => (
                <div
                  key={idx}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <div>
                    <p className="font-semibold text-lp-ink">{row.job}</p>
                    <p className="mt-0.5 text-[11px] text-lp-muted">
                      {row.client} · {row.ver}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-bold text-lp-ink">
                      {row.amount}
                    </span>
                    <span
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${row.cls}`}
                    >
                      {row.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-lg bg-lp-subtle p-5">
            <div>
              <p className="text-xs font-semibold text-lp-ink">
                Điểm khác biệt của PactVault
              </p>
              <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-lp-body">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lp-success" />
                  <span>Biết chính xác khách đã mở link xem hợp đồng bao nhiêu lần.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lp-success" />
                  <span>Tự động gom Task phát sinh từ chat vào danh sách chờ báo giá.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lp-success" />
                  <span>Xuất báo cáo công nợ CSV chỉ với 1 cú nhấp chuột.</span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={() => onSelectStage('brief')}
              className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-md bg-lp-ink px-4 py-2.5 text-xs font-semibold text-lp-inverse transition hover:bg-lp-ink-hover"
            >
              <span>Xem bước tiếp: AI Bóc tách Brief</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      );
    }

    if (stage === 'brief') {
      return (
        <HeroBriefExtractorSlide
          briefIdx={briefIdx}
          isStageActive={isCurrentSlide && activeStage === 'brief'}
          running={running}
          stepDurationMs={stepDurationMs}
          stepSeq={stepSeq}
          onSelectBrief={onSelectBrief}
        />
      );
    }

    if (stage === 'contract') {
      return (
        <HeroBotContractSlide
          botTriggered={botTriggered}
          onToggleBot={() => {
            setBotTriggered((v) => !v);
            onUserInteract?.();
          }}
        />
      );
    }

    if (stage === 'proofing') {
      return (
        <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-widest text-[#16A394]">
                  ONLINE PROOFING · CHỐNG VỠ NÉT &amp; FILE RỖNG
                </p>
                <h4 className="mt-0.5 font-serif text-lg font-semibold text-lp-ink">
                  Khách kiểm chứng chất lượng thật 100% trước khi thanh toán
                </h4>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCropZoomOn((v) => !v);
                  onUserInteract?.();
                }}
                className="inline-flex items-center gap-2 rounded-md border border-lp-line px-3 py-1.5 text-xs font-semibold text-lp-ink"
              >
                <span
                  className={`inline-block h-2.5 w-2.5 rounded-full ${
                    cropZoomOn ? 'bg-[#18B89A]' : 'bg-[#98A2B3]'
                  }`}
                />
                <span>Chế độ: {cropZoomOn ? 'Mẫu soi nét gốc 1:1' : 'Bản toàn cảnh Watermark'}</span>
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-md border border-lp-line bg-lp-subtle p-4">
                <span className="rounded-xs bg-lp-ink px-2 py-0.5 font-mono text-[10px] font-semibold text-lp-inverse">
                  WATERMARK PREVIEW
                </span>
                <p className="mt-3 text-xs font-semibold text-lp-ink">
                  Bố cục tổng thể được đóng dấu chéo bảo vệ
                </p>
                <p className="mt-1 text-[11.5px] text-lp-muted">
                  Chặn chuột phải &amp; chống chụp màn hình lấy cắp thiết kế khi chưa tất toán.
                </p>
              </div>

              <div
                className={`rounded-md border p-4 transition ${
                  cropZoomOn
                    ? 'border-[#18B89A] bg-lp-mint-soft'
                    : 'border-lp-line bg-lp-subtle'
                }`}
              >
                <span className="inline-flex items-center gap-1 rounded-xs bg-[#18B89A] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                  <SearchCheck className="h-3 w-3" />
                  1:1 UNBLURRED PIXEL
                </span>
                <p className="mt-3 text-xs font-semibold text-lp-ink">
                  Cắt trực tiếp 100% điểm ảnh từ tệp gốc 4K
                </p>
                <p className="mt-1 text-[11.5px] text-lp-body">
                  Khách soi rõ từng sợi tóc, nét vector mà Freelancer không lộ toàn bộ file gốc.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-lg bg-[#0B0C14] p-5 text-white">
            <p className="font-mono text-[11px] font-semibold text-[#FBBF24]">
              ZIP CENTRAL DIRECTORY INSPECTOR
            </p>
            <p className="mt-1 text-sm font-semibold">
              Quét ruột gói nén .ZIP tự động
            </p>
            <div className="mt-3 divide-y divide-white/10 border-y border-white/10 font-mono text-[11.5px] text-[#CBD5E1]">
              <div className="flex justify-between py-2">
                <span>Brand_Logo_Master.ai</span>
                <span className="text-[#34D399]">42.8 MB · Hợp lệ</span>
              </div>
              <div className="flex justify-between py-2">
                <span>Guidelines_Print_CMYK.pdf</span>
                <span className="text-[#34D399]">18.4 MB · Hợp lệ</span>
              </div>
              <div className="flex justify-between py-2">
                <span>Kiểm tra tệp rỗng 0KB</span>
                <span className="text-[#34D399]">0 tệp giả mạo</span>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="grid items-center gap-6 p-5 sm:p-7 lg:grid-cols-[1fr_1fr]">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-lp-muted">
            TRẢI NGHIỆM MỞ KHÓA TỨC THÌ
          </p>
          <h4 className="mt-1.5 font-serif text-2xl font-semibold text-lp-ink">
            Bấm thử nút mô phỏng khách quét mã VietQR bên phải
          </h4>
          <p className="mt-2.5 text-xs leading-relaxed text-lp-body sm:text-sm">
            Ngay khi ngân hàng ghi nhận giao dịch đúng mã nội dung{' '}
            <code className="font-mono font-bold text-lp-ink">PV738957</code>, khóa két tự động mở để khách tải tệp gốc chất lượng cao nhất.
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onToggleDemoPaid()}
              className="inline-flex items-center gap-2 rounded-md bg-lp-ink px-4 py-2.5 text-xs font-semibold text-lp-inverse transition hover:bg-lp-ink-hover"
            >
              {demoPaid ? (
                <>
                  <Lock className="h-3.5 w-3.5" />
                  <span>Đặt lại trạng thái Chờ thanh toán</span>
                </>
              ) : (
                <>
                  <Unlock className="h-3.5 w-3.5 text-[#22C55E]" />
                  <span>Mô phỏng Khách vừa chuyển khoản xong</span>
                </>
              )}
            </button>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-md border border-lp-line bg-lp-surface px-4 py-2.5 text-xs font-semibold text-lp-ink hover:bg-lp-hover"
            >
              <span>Tạo phòng thật của bạn</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="rounded-lg bg-lp-beige p-4">
          <div className="rounded-md bg-lp-surface p-5 shadow-xs">
            <div className="flex items-center justify-between border-b border-lp-line pb-3 text-xs">
              <span className="font-semibold text-lp-ink">
                {demoPaid ? 'Đã tất toán 100%' : 'Thanh toán 1 / 1 · HĐ v2.0'}
              </span>
              <span className="font-mono text-[11px] text-lp-muted">
                Mã CK: PV738957
              </span>
            </div>
            <p className="mt-3 text-xs text-lp-muted">Số tiền thanh toán</p>
            <p className="mt-0.5 font-mono text-2xl font-bold text-lp-ink">
              3.650.000 ₫
            </p>

            {demoPaid ? (
              <div className="mt-4 space-y-2">
                <div className="rounded-md bg-lp-success-soft p-3 text-xs font-medium text-lp-success">
                  Đã đối soát thành công! Toàn bộ tệp gốc không đóng dấu đã sẵn sàng tải xuống:
                </div>
                <div className="flex items-center justify-between rounded-md bg-lp-ink px-4 py-2.5 text-xs font-semibold text-lp-inverse">
                  <span>Lookbook_Master_RAW_Full.zip (184 MB)</span>
                  <span className="text-[#22C55E]">Tải ngay ↓</span>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onToggleDemoPaid(true)}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-md bg-lp-ink py-3 text-xs font-semibold text-lp-inverse transition hover:bg-lp-ink-hover"
              >
                <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
                <span>Bấm mô phỏng quét VietQR 3.650.000 ₫</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="mt-6 rounded-2xl bg-lp-beige p-3.5 shadow-lg transition-all duration-300 sm:p-6">
      <div className="overflow-hidden rounded-xl border border-lp-line bg-lp-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-lp-line bg-lp-subtle px-5 py-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#22C55E]" />
            <span className="ml-1 font-mono text-[11px] font-semibold text-lp-body">
              {dict.hero.windowLabel} ·{' '}
              {HERO_STAGE_TABS.find((t) => t.id === activeStage)?.eyebrow}
            </span>
          </div>
          <span className="text-[11.5px] font-medium text-lp-muted">
            {dict.hero.windowHint}
          </span>
        </div>

        <AutoSlideViewport activeIndex={trackIdx} instantSnap={instantSnap}>
          {SLIDE_TRACK_STAGES.map((stageKey, slideIdx) => (
            <React.Fragment key={`${stageKey}-${slideIdx}`}>
              {renderStageSlide(stageKey, slideIdx === trackIdx)}
            </React.Fragment>
          ))}
        </AutoSlideViewport>
      </div>
    </div>
  );
}
