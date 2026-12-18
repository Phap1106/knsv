import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  subtitle?: string | null;
  iconOnly?: boolean;
  hideSubtitleOnMobile?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { icon: 26, title: 'text-sm', sub: 'text-[10px]' },
  md: { icon: 32, title: 'text-[15.5px]', sub: 'text-[11px]' },
  lg: { icon: 38, title: 'text-lg', sub: 'text-xs' },
};

export default function BrandLogo({
  size = 'md',
  subtitle = 'Phòng thỏa thuận & bàn giao số',
  iconOnly = false,
  hideSubtitleOnMobile = false,
  className = '',
}: BrandLogoProps) {
  const cfg = SIZE_MAP[size];

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={cfg.icon}
        height={cfg.icon}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="36" height="36" rx="9" fill="#141413" />
        <rect
          x="0.75"
          y="0.75"
          width="34.5"
          height="34.5"
          rx="8.25"
          stroke="#2D2C29"
          strokeWidth="1.5"
        />
        <path
          d="M10.5 8.5H20.2C23.6794 8.5 26.5 11.3206 26.5 14.8C26.5 18.2794 23.6794 21.1 20.2 21.1H14.5V27.5H10.5V8.5Z"
          fill="#FAF9F6"
        />
        <path
          d="M14.5 12.3V17.3H19.9C21.2807 17.3 22.4 16.1807 22.4 14.8C22.4 13.4193 21.2807 12.3 19.9 12.3H14.5Z"
          fill="#141413"
        />
        <circle cx="23.2" cy="24.8" r="3.4" fill="#16A34A" />
        <path
          d="M21.8 24.85L22.75 25.8L24.75 23.8"
          stroke="#FAF9F6"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {!iconOnly && (
        <span className="flex min-w-0 flex-col leading-tight">
          <span
            className={`truncate font-semibold tracking-tight text-[#141413] dark:text-[#F5F6FA] ${cfg.title}`}
          >
            PactVault
          </span>
          {subtitle && (
            <span
              className={`truncate text-[#7A766D] dark:text-[#858BA0] ${cfg.sub} ${
                hideSubtitleOnMobile ? 'hidden sm:block' : ''
              }`}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
