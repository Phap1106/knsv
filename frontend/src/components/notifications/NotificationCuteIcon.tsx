'use client';

import React from 'react';
import {
  Bell,
  Check,
  MessageCircle,
  Sparkles,
  Star,
} from 'lucide-react';
import { resolveCuteNotificationIconPath } from '@/lib/bot-web-alert.util';

interface NotificationCuteIconProps {
  category?: string;
  size?: 'sm' | 'md';
}

/**
 * Icon thông báo đáng yêu, đơn giản, nhẹ (dùng SVG local sẵn có /icon_bot/*.svg + huy hiệu góc pastel).
 */
export default function NotificationCuteIcon({
  category,
  size = 'md',
}: NotificationCuteIconProps) {
  const faceSrc = resolveCuteNotificationIconPath(category);
  const boxCls = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';
  const imgCls = size === 'sm' ? 'h-5 w-5' : 'h-5.5 w-5.5';

  let bgTone = 'bg-[#EFF6FF] ring-[#BFDBFE] dark:bg-[#172554]/60 dark:ring-[#1E3A8A]';
  let badgeTone = 'bg-[#2563EB] text-white';
  let BadgeIcon = MessageCircle;

  if (
    category === 'PAYMENT_UNLOCKED' ||
    category === 'PREVIEW_ACCEPTED' ||
    category === 'CONTRACT_APPROVED'
  ) {
    bgTone = 'bg-[#ECFDF3] ring-[#BBF7D0] dark:bg-[#14532D]/40 dark:ring-[#166534]';
    badgeTone = 'bg-[#16A34A] text-white';
    BadgeIcon = Check;
  } else if (category === 'FILE_UPLOADED' || category === 'QUOTE_SENT') {
    bgTone = 'bg-[#EFF6FF] ring-[#BFDBFE] dark:bg-[#172554]/60 dark:ring-[#1E3A8A]';
    badgeTone = 'bg-[#2563EB] text-white';
    BadgeIcon = Sparkles;
  } else if (category === 'REVIEW_POSTED') {
    bgTone = 'bg-[#FFFBEB] ring-[#FDE68A] dark:bg-[#451A03]/50 dark:ring-[#78350F]';
    badgeTone = 'bg-[#F59E0B] text-white';
    BadgeIcon = Star;
  } else if (
    category === 'PROMPT' ||
    category === 'REVISION_REQUESTED' ||
    category === 'PAYMENT_NOTIFIED'
  ) {
    bgTone = 'bg-[#FFFBEB] ring-[#FDE68A] dark:bg-[#451A03]/50 dark:ring-[#78350F]';
    badgeTone = 'bg-[#D97706] text-white';
    BadgeIcon = Bell;
  }

  return (
    <div
      className={`relative inline-flex ${boxCls} shrink-0 items-center justify-center rounded-full ring-1 ${bgTone}`}
    >
      <img
        src={faceSrc}
        alt=""
        aria-hidden="true"
        className={`${imgCls} select-none object-contain dark:invert`}
      />
      <span
        className={`absolute -bottom-0.5 -right-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full ring-2 ring-white dark:ring-[#151824] ${badgeTone}`}
      >
        <BadgeIcon className="h-2.5 w-2.5" />
      </span>
    </div>
  );
}
