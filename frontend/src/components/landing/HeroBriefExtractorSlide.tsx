'use client';

import React, { useMemo } from 'react';
import { ShieldCheck, Wand2 } from 'lucide-react';
import { AutoSlideTabBar, AutoSlideViewport } from './AutoSlideTabBar';
import { BRIEF_DEMO_PRESETS } from './HoneyBookLandingData';

interface HeroBriefExtractorSlideProps {
  briefIdx: number;
  isStageActive: boolean;
  running: boolean;
  stepDurationMs: number;
  stepSeq: number;
  onSelectBrief: (idx: number) => void;
}

export function HeroBriefExtractorSlide({
  briefIdx,
  isStageActive,
  running,
  stepDurationMs,
  stepSeq,
  onSelectBrief,
}: HeroBriefExtractorSlideProps) {
  const briefTabItems = useMemo(
    () => BRIEF_DEMO_PRESETS.map((p) => ({ id: p.id, label: p.badge })),
    [],
  );

  return (
    <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[0.95fr_1.05fr]">
      <div className="min-w-0 space-y-3">
        <p className="text-xs font-semibold text-lp-ink">
          1. Chọn thử 1 tin nhắn khách Việt Nam gửi qua Zalo/Messenger:
        </p>

        <AutoSlideTabBar
          items={briefTabItems}
          activeIndex={briefIdx}
          durationMs={stepDurationMs}
          progressKey={`brief-sub-${briefIdx}-${stepSeq}`}
          running={running && isStageActive}
          align="start"
          onSelect={(idx) => onSelectBrief(idx)}
        />

        <AutoSlideViewport activeIndex={briefIdx}>
          {BRIEF_DEMO_PRESETS.map((preset) => (
            <div key={preset.id} className="space-y-3">
              <div className="rounded-lg border border-lp-line bg-lp-subtle p-4 text-xs leading-relaxed text-lp-body">
                <p className="mb-1 font-mono text-[10.5px] uppercase text-lp-muted">
                  Tin nhắn gốc của khách:
                </p>
                <p className="italic">&ldquo;{preset.rawChat}&rdquo;</p>
              </div>

              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-lp-success">
                <Wand2 className="h-3.5 w-3.5 shrink-0" />
                <span>{preset.slangHint}</span>
              </div>
            </div>
          ))}
        </AutoSlideViewport>
      </div>

      <div className="min-w-0 overflow-hidden rounded-lg border border-lp-line bg-lp-surface p-5">
        <div className="flex items-center justify-between border-b border-lp-line pb-3">
          <span className="text-xs font-bold text-lp-ink">
            2. Hợp đồng chuẩn tự động tạo sau 2 giây
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-lp-success">
            <ShieldCheck className="h-3.5 w-3.5" />
            SHA-256 Ready
          </span>
        </div>

        <AutoSlideViewport activeIndex={briefIdx}>
          {BRIEF_DEMO_PRESETS.map((preset) => (
            <div key={preset.id}>
              <h4 className="mt-3 font-serif text-base font-semibold text-lp-ink">
                {preset.parsedTitle}
              </h4>

              <p className="mt-2 font-serif text-xs leading-7 text-lp-body">
                Khách hàng{' '}
                <span className="rounded-xs bg-lp-highlight px-1.5 py-0.5 font-semibold">
                  {preset.clientName}
                </span>{' '}
                · Tổng giá trị{' '}
                <span className="rounded-xs bg-lp-highlight px-1.5 py-0.5 font-mono font-semibold">
                  {preset.baseAmount}
                </span>{' '}
                (tạm ứng{' '}
                <span className="rounded-xs bg-lp-highlight px-1.5 py-0.5 font-mono font-semibold">
                  {preset.depositAmount}
                </span>
                ) · Hạn bàn giao{' '}
                <span className="rounded-xs bg-lp-highlight px-1.5 py-0.5 font-semibold">
                  {preset.deadline}
                </span>{' '}
                · Hỗ trợ{' '}
                <span className="rounded-xs bg-lp-highlight px-1.5 py-0.5 font-semibold">
                  {preset.revisions}
                </span>
                .
              </p>

              <ul className="mt-3 space-y-1.5 border-t border-lp-line pt-3 text-xs text-lp-body">
                {preset.deliverables.map((d, i) => (
                  <li key={i}>• {d}</li>
                ))}
              </ul>
            </div>
          ))}
        </AutoSlideViewport>
      </div>
    </div>
  );
}
