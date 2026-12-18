'use client';

import React from 'react';
import { ChevronDown } from 'lucide-react';

export interface CenteredSelectOption {
  value: string;
  label: string;
}

interface CenteredSelectProps {
  value: string;
  onChange: (nextValue: string) => void;
  options: CenteredSelectOption[];
  ariaLabel: string;
  className?: string;
  iconClassName?: string;
}

/**
 * Ô chọn chuẩn căn giữa dọc tuyệt đối (Flexbox 50%) trên mọi trình duyệt Mobile/Tablet/Desktop,
 * giữ nguyên trải nghiệm menu chọn gốc của hệ điều hành (iOS/Android/Windows/macOS).
 */
export default function CenteredSelect({
  value,
  onChange,
  options,
  ariaLabel,
  className = '',
  iconClassName = 'h-4 w-4 text-[#6E6B63]',
}: CenteredSelectProps) {
  const activeOption =
    options.find((o) => o.value === value) || options[0] || null;

  return (
    <div
      className={`relative flex w-full items-center justify-between transition ${className}`}
    >
      <span className="min-w-0 flex-1 truncate pr-2 leading-normal">
        {activeOption ? activeOption.label : ''}
      </span>
      <ChevronDown className={`pointer-events-none shrink-0 ${iconClassName}`} />
      <select
        value={value}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
