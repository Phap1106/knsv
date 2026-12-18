'use client';

import React, { useMemo, useState } from 'react';
import { formatVnd } from '@/lib/format';

interface WayfrontActivityChartProps {
  deals: any[];
  stats: {
    totalDeals: number;
    totalCollected: number;
    totalScopeRescued: number;
  };
}

interface ChartBucket {
  label: string;
  subLabel: string;
  totalValue: number;
  collectedOrAddonValue: number;
  count: number;
}

export default function WayfrontActivityChart({
  deals,
  stats,
}: WayfrontActivityChartProps) {
  const [mode, setMode] = useState<'stages' | 'cohorts'>('cohorts');

  const totalPipeline = useMemo(
    () => deals.reduce((acc, d) => acc + Number(d.totalAmount || 0), 0),
    [deals],
  );

  const buckets: ChartBucket[] = useMemo(() => {
    if (mode === 'stages' || deals.length === 0) {
      const s1 = deals.filter((d) => !d.clientConfirmedAt);
      const s2 = deals.filter(
        (d) =>
          Boolean(d.clientConfirmedAt) &&
          (d.filesCount || 0) === 0 &&
          d.dealStatus !== 'COMPLETED_UNLOCKED',
      );
      const s3 = deals.filter(
        (d) =>
          (d.filesCount || 0) > 0 && d.dealStatus !== 'COMPLETED_UNLOCKED',
      );
      const s4 = deals.filter((d) => d.dealStatus === 'COMPLETED_UNLOCKED');

      return [
        {
          label: 'Chờ ký HĐ',
          subLabel: `${s1.length} dự án`,
          totalValue: s1.reduce((a, d) => a + Number(d.totalAmount || 0), 0),
          collectedOrAddonValue: s1.reduce((a, d) => a + Number(d.paidAmount || 0), 0),
          count: s1.length,
        },
        {
          label: 'Đang thực hiện',
          subLabel: `${s2.length} dự án`,
          totalValue: s2.reduce((a, d) => a + Number(d.totalAmount || 0), 0),
          collectedOrAddonValue: s2.reduce((a, d) => a + Number(d.paidAmount || 0), 0),
          count: s2.length,
        },
        {
          label: 'Chờ nghiệm thu / QR',
          subLabel: `${s3.length} dự án`,
          totalValue: s3.reduce((a, d) => a + Number(d.totalAmount || 0), 0),
          collectedOrAddonValue: s3.reduce((a, d) => a + Number(d.paidAmount || 0), 0),
          count: s3.length,
        },
        {
          label: 'Đã tất toán',
          subLabel: `${s4.length} dự án`,
          totalValue: s4.reduce((a, d) => a + Number(d.totalAmount || 0), 0),
          collectedOrAddonValue: s4.reduce((a, d) => a + Number(d.paidAmount || 0), 0),
          count: s4.length,
        },
      ];
    }

    // Chia theo 4 đợt thời gian từ cũ đến mới giống đồ thị 4 cột tăng trưởng của Wayfront
    const sortedAsc = [...deals].sort(
      (a, b) =>
        new Date(a.createdAt || 0).getTime() -
        new Date(b.createdAt || 0).getTime(),
    );

    const groups: any[][] = [[], [], [], []];
    sortedAsc.forEach((d, idx) => {
      const slot = Math.min(
        3,
        Math.floor((idx * 4) / Math.max(1, sortedAsc.length)),
      );
      groups[slot].push(d);
    });

    return groups.map((grp, i) => {
      const firstDate = grp[0]?.createdAt ? new Date(grp[0].createdAt) : null;
      const dateLabel = firstDate
        ? `${String(firstDate.getDate()).padStart(2, '0')}/${String(
            firstDate.getMonth() + 1,
          ).padStart(2, '0')} (Đợt ${i + 1})`
        : `Đợt ${i + 1}`;
      return {
        label: dateLabel,
        subLabel: `${grp.length} dự án`,
        totalValue: grp.reduce((a, d) => a + Number(d.totalAmount || 0), 0),
        collectedOrAddonValue: grp.reduce(
          (a, d) => a + Number(d.paidAmount || 0) + Number(d.extraAmount || 0),
          0,
        ),
        count: grp.length,
      };
    });
  }, [deals, mode]);

  const maxVal = Math.max(
    1_000_000,
    ...buckets.map((b) => Math.max(b.totalValue, b.collectedOrAddonValue)),
  );
  const midScaleLabel = formatVnd(Math.round(maxVal / 2));
  const topScaleLabel = formatVnd(maxVal);

  return (
    <div className="py-5">
      {/* Wayfront Chart Header & Inline Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#64748B] dark:text-[#858BA0]">
            HOẠT ĐỘNG CÔNG VIỆC
          </span>
          <span className="text-[#94A3B8] dark:text-[#64748B]">
            {deals.length} dự án • Tổng{' '}
            <span className="whitespace-nowrap">{formatVnd(totalPipeline)}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#475569] dark:text-[#CBD5E1]">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#93C5FD]" />
            Giá trị hợp đồng
          </span>
          <span className="inline-flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium text-[#475569] dark:text-[#CBD5E1]">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#2563EB]" />
            <span>
              Đã thu (<span className="whitespace-nowrap">{formatVnd(stats.totalCollected)}</span>) &amp; Phụ lục (
              <span className="whitespace-nowrap">+{formatVnd(stats.totalScopeRescued)}</span>)
            </span>
          </span>
        </div>

        <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-[11px] dark:border-[#23273A] dark:bg-[#151824]">
          <button
            type="button"
            onClick={() => setMode('cohorts')}
            className={`rounded-md px-2.5 py-1 font-medium transition ${
              mode === 'cohorts'
                ? 'bg-white font-semibold text-[#0F172A] shadow-2xs dark:bg-[#1E2436] dark:text-[#F5F6FA]'
                : 'text-[#64748B] hover:text-[#0F172A] dark:text-[#858BA0] dark:hover:text-[#F5F6FA]'
            }`}
          >
            Theo đợt dự án
          </button>
          <button
            type="button"
            onClick={() => setMode('stages')}
            className={`rounded-md px-2.5 py-1 font-medium transition ${
              mode === 'stages'
                ? 'bg-white font-semibold text-[#0F172A] shadow-2xs dark:bg-[#1E2436] dark:text-[#F5F6FA]'
                : 'text-[#64748B] hover:text-[#0F172A] dark:text-[#858BA0] dark:hover:text-[#F5F6FA]'
            }`}
          >
            Theo 4 chặng tiến độ
          </button>
        </div>
      </div>

      {/* Wayfront Signature Soft-Blue 4-Bar Chart */}
      <div className="relative mt-5 h-[196px] w-full pl-16 sm:pl-20">
        {/* Horizontal Gridlines */}
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between pb-7">
          <div className="flex items-center gap-3">
            <span className="w-14 sm:w-16 text-right font-mono text-[10.5px] text-[#94A3B8] dark:text-[#64748B]">
              {topScaleLabel.replace(/\s?₫|\s?đ/i, '')}
            </span>
            <div className="flex-1 border-b border-dashed border-[#EEF2F6] dark:border-[#1E2233]" />
          </div>
          <div className="flex items-center gap-3">
            <span className="w-14 sm:w-16 text-right font-mono text-[10.5px] text-[#94A3B8] dark:text-[#64748B]">
              {midScaleLabel.replace(/\s?₫|\s?đ/i, '')}
            </span>
            <div className="flex-1 border-b border-dashed border-[#EEF2F6] dark:border-[#1E2233]" />
          </div>
          <div className="flex items-center gap-3">
            <span className="w-14 sm:w-16 text-right font-mono text-[10.5px] text-[#94A3B8] dark:text-[#64748B]">
              0
            </span>
            <div className="flex-1 border-b border-[#EAECF0] dark:border-[#23273A]" />
          </div>
        </div>

        {/* 4 Rounded Blue Columns */}
        <div className="relative z-10 grid h-full grid-cols-4 items-end gap-4 pb-7 pt-2 sm:gap-8">
          {buckets.map((b, idx) => {
            const totalHeightPct =
              b.totalValue > 0
                ? Math.max(12, Math.min(100, Math.round((b.totalValue / maxVal) * 100)))
                : 4;
            const capRatio =
              b.totalValue > 0
                ? Math.min(
                    100,
                    Math.max(
                      b.collectedOrAddonValue > 0 ? 14 : 0,
                      Math.round((b.collectedOrAddonValue / b.totalValue) * 100),
                    ),
                  )
                : 0;

            return (
              <div
                key={idx}
                className="group relative flex h-full flex-col items-center justify-end"
              >
                {/* Hover Tooltip */}
                <div className="pointer-events-none absolute -top-2 z-20 hidden -translate-y-full whitespace-nowrap rounded-lg bg-[#0F172A] px-2.5 py-1.5 text-[11px] text-white shadow-md group-hover:block">
                  <p className="font-semibold">
                    {b.label} ({b.subLabel})
                  </p>
                  <p className="font-mono text-[#93C5FD]">
                    Tổng HĐ: {formatVnd(b.totalValue)}
                  </p>
                  <p className="font-mono text-[#60A5FA]">
                    Đã thu / Phụ lục: {formatVnd(b.collectedOrAddonValue)}
                  </p>
                </div>

                {/* Stacked Bar matching Wayfront Spherule */}
                <div
                  style={{ height: `${totalHeightPct}%` }}
                  className={`relative flex w-full max-w-[148px] flex-col justify-start overflow-hidden rounded-t-lg transition-all duration-300 ${
                    b.totalValue > 0
                      ? 'bg-[#9DC3FC] group-hover:bg-[#8AB6FB] dark:bg-[#1E3A8A] dark:group-hover:bg-[#1D4ED8]'
                      : 'bg-[#F1F5F9] dark:bg-[#161925]'
                  }`}
                >
                  {capRatio > 0 && (
                    <div
                      style={{ height: `${capRatio}%` }}
                      className="w-full rounded-t-lg bg-[#3B76F6] transition-all duration-300"
                    />
                  )}
                </div>

                <div className="absolute -bottom-6 flex flex-col items-center text-center">
                  <span className="truncate text-[11px] font-medium text-[#64748B] dark:text-[#858BA0]">
                    {b.label}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
