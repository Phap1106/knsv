'use client';

import React from 'react';

/**
 * Dashboard-matched clean Ocean-Blue inline variable highlight
 * with crisp readability in both Light Mode and Dark Mode.
 */
export function BonsaiHighlightVar({
  children,
  mono = false,
}: {
  children: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <mark
      className={`rounded-[4px] bg-[#EFF6FF] px-1.5 py-0.5 font-semibold text-[#0F172A] ring-1 ring-[#BFDBFE]/80 dark:bg-[#172554]/70 dark:text-[#E0F2FE] dark:ring-[#3B82F6]/35 ${
        mono ? 'whitespace-nowrap font-mono text-[0.94em]' : ''
      }`}
    >
      {children}
    </mark>
  );
}

export function BonsaiOverviewRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2 py-1 text-xs">
      <span className="text-[#64748B] dark:text-[#94A3B8]">{label}</span>
      <span
        className={`text-right font-medium text-[#0F172A] dark:text-[#F1F5F9] ${
          mono ? 'font-mono' : ''
        }`}
      >
        {value}
      </span>
    </div>
  );
}
