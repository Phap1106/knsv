'use client';

import React, { useEffect, useState } from 'react';
import { Bell, Loader2, X } from 'lucide-react';
import { isBotWebNotifyAcceptedLocal } from '@/lib/bot-web-alert.util';
import {
  FEED_UPDATED_EVENT,
  requestAndEnableDeviceNotifications,
} from '@/lib/notification-center.util';
import {
  isNotifyPromptSnoozedCookie,
  SESSION_CHANGED_EVENT,
  snoozeNotifyPromptCookie,
} from '@/lib/session';
import {
  getActiveFloatingDialogKind,
  subscribeFloatingDialogQueue,
} from '@/lib/ui-dialog-queue.util';

interface BotNotificationOptInBarProps {
  viewerRole: 'OWNER' | 'CLIENT';
  roomCode?: string;
  roomToken?: string | null;
  hideAcceptedStrip?: boolean;
}

/**
 * Thanh bật nhanh thông báo nội tuyến trong phòng giao dịch:
 * - Tự ẩn khi người dùng đã bật thông báo, đã chọn "Để sau", hoặc khi đang hiển thị một hộp thoại nổi khác (Face ID / Toast) để tránh dồn nhiều câu hỏi cùng lúc trên Mobile.
 */
export default function BotNotificationOptInBar({
  viewerRole,
  roomCode,
}: BotNotificationOptInBarProps) {
  const [accepted, setAccepted] = useState(true);
  const [loading, setLoading] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [deferredByOverlay, setDeferredByOverlay] = useState(false);

  useEffect(() => {
    const sync = () => {
      setAccepted(isBotWebNotifyAcceptedLocal());
      setDismissed(isNotifyPromptSnoozedCookie());
      setDeferredByOverlay(getActiveFloatingDialogKind() !== null);
    };
    sync();
    const unsubQueue = subscribeFloatingDialogQueue(sync);
    window.addEventListener(SESSION_CHANGED_EVENT, sync);
    window.addEventListener(FEED_UPDATED_EVENT, sync);
    return () => {
      unsubQueue();
      window.removeEventListener(SESSION_CHANGED_EVENT, sync);
      window.removeEventListener(FEED_UPDATED_EVENT, sync);
    };
  }, []);

  const handleAccept = () => {
    setAccepted(true);
    setLoading(false);
    void requestAndEnableDeviceNotifications({ welcomeRoomCode: roomCode });
  };

  const handleDismiss = () => {
    setDismissed(true);
    snoozeNotifyPromptCookie();
    window.dispatchEvent(new Event(FEED_UPDATED_EVENT));
  };

  if (accepted || dismissed || deferredByOverlay) {
    return null;
  }

  return (
    <div
      data-pv-inline-notify-bar="1"
      className="mb-4 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#EAECF0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs dark:border-[#23273A] dark:bg-[#151824]"
    >
      <div className="flex items-center gap-2 text-[#344054] dark:text-[#CBD5E1]">
        <Bell className="h-4 w-4 shrink-0 text-[#2563EB]" />
        <span>
          Bật chuông báo khi{' '}
          {viewerRole === 'CLIENT'
            ? 'chủ phòng gửi tin nhắn hoặc cập nhật tiến độ'
            : 'khách hàng gửi tin nhắn, ký hợp đồng hoặc thanh toán'}
          .
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleAccept}
          disabled={loading}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1D4ED8] disabled:opacity-50"
        >
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>Bật chuông</span>
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Để sau"
          title="Để sau"
          className="rounded-md p-1 text-[#667085] hover:bg-[#EAECF0] hover:text-[#111318]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
