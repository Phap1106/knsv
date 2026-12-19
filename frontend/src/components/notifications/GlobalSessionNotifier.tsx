'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { X } from 'lucide-react';
import NotificationCuteIcon from './NotificationCuteIcon';
import {
  BotWebPopupPayload,
  isBotWebNotifyAcceptedLocal,
  triggerBotWebAndOsNotification,
} from '@/lib/bot-web-alert.util';
import {
  addIncomingNotificationToFeed,
  bindSubscriptionsForActiveCookieSessions,
  CLEAR_TOASTS_EVENT,
  FEED_UPDATED_EVENT,
  markAllActiveSessionNotificationsRead,
  requestAndEnableDeviceNotifications,
  syncUnreadNotificationsOnceForSession,
} from '@/lib/notification-center.util';
import {
  acquireSharedSocket,
  releaseSharedSocket,
} from '@/lib/realtime-socket.singleton';
import {
  getActiveCookieSessionSummary,
  isNotifyPromptSnoozedCookie,
  SESSION_CHANGED_EVENT,
  snoozeNotifyPromptCookie,
} from '@/lib/session';
import {
  isFloatingDialogSlotActive,
  releaseFloatingDialogSlot,
  requestFloatingDialogSlot,
  subscribeFloatingDialogQueue,
} from '@/lib/ui-dialog-queue.util';

const NOTIFY_PROMPT_SLOT_ID = 'global-notify-permission-prompt';
const ALERT_TOAST_SLOT_ID = 'global-alert-toast';

/**
 * Bộ điều phối thông báo & hàng đợi hộp thoại toàn cục:
 * - Nếu người dùng CHƯA bật thông báo: tuyệt đối không đồng bộ, không nhận và không hiển thị bất kỳ Toast thông báo nào.
 * - Phối hợp qua hàng đợi hộp thoại đơn (1 hộp thoại nổi tại 1 thời điểm, cách nhau 1.1s), không bao giờ chồng đè với Face ID hoặc thanh bật chuông nội tuyến.
 */
export default function GlobalSessionNotifier() {
  const router = useRouter();
  const pathname = usePathname();
  const [wantsPermissionPrompt, setWantsPermissionPrompt] = useState(false);
  const [toastQueue, setToastQueue] = useState<BotWebPopupPayload[]>([]);
  const [sessionSig, setSessionSig] = useState('');
  const [notifyAccepted, setNotifyAccepted] = useState(false);
  const [, setQueueTick] = useState(0);

  useEffect(() => {
    return subscribeFloatingDialogQueue(() => setQueueTick((n) => n + 1));
  }, []);

  useEffect(() => {
    const refreshSessionState = () => {
      const summary = getActiveCookieSessionSummary();
      const nextSig = summary.hasAnyActiveSession
        ? `${summary.ownerUserId || ''}|${summary.clientRoomCodes.join(',')}`
        : '';
      setSessionSig((prev) => (prev === nextSig ? prev : nextSig));

      const accepted = isBotWebNotifyAcceptedLocal();
      setNotifyAccepted(accepted);
      if (!accepted) {
        setToastQueue([]);
        releaseFloatingDialogSlot(ALERT_TOAST_SLOT_ID);
      }

      const osDenied =
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'denied';

      if (
        !summary.hasAnyActiveSession ||
        accepted ||
        isNotifyPromptSnoozedCookie() ||
        osDenied
      ) {
        setWantsPermissionPrompt(false);
        releaseFloatingDialogSlot(NOTIFY_PROMPT_SLOT_ID);
      }
    };

    refreshSessionState();
    window.addEventListener(SESSION_CHANGED_EVENT, refreshSessionState);
    window.addEventListener(FEED_UPDATED_EVENT, refreshSessionState);
    return () => {
      window.removeEventListener(SESSION_CHANGED_EVENT, refreshSessionState);
      window.removeEventListener(FEED_UPDATED_EVENT, refreshSessionState);
    };
  }, []);

  // Chỉ đề xuất hộp thoại nổi xin quyền thông báo khi có phiên làm việc thật VÀ trang hiện tại chưa có sẵn thanh bật chuông nội tuyến
  useEffect(() => {
    if (!sessionSig || notifyAccepted) {
      setWantsPermissionPrompt(false);
      releaseFloatingDialogSlot(NOTIFY_PROMPT_SLOT_ID);
      return;
    }

    const timer = window.setTimeout(() => {
      const osDenied =
        'Notification' in window && Notification.permission === 'denied';
      const hasInlineOptInBar = Boolean(
        typeof document !== 'undefined' &&
          document.querySelector('[data-pv-inline-notify-bar="1"]'),
      );
      if (
        !isBotWebNotifyAcceptedLocal() &&
        !isNotifyPromptSnoozedCookie() &&
        !osDenied &&
        !hasInlineOptInBar
      ) {
        setWantsPermissionPrompt(true);
      } else {
        setWantsPermissionPrompt(false);
        releaseFloatingDialogSlot(NOTIFY_PROMPT_SLOT_ID);
      }
    }, 1400);

    return () => window.clearTimeout(timer);
  }, [sessionSig, notifyAccepted, pathname]);

  useEffect(() => {
    if (wantsPermissionPrompt) {
      requestFloatingDialogSlot(NOTIFY_PROMPT_SLOT_ID, 'NOTIFY_PROMPT');
    } else {
      releaseFloatingDialogSlot(NOTIFY_PROMPT_SLOT_ID);
    }
    return () => {
      if (!wantsPermissionPrompt) {
        releaseFloatingDialogSlot(NOTIFY_PROMPT_SLOT_ID);
      }
    };
  }, [wantsPermissionPrompt]);

  useEffect(() => {
    const onIncoming = (e: Event) => {
      if (!isBotWebNotifyAcceptedLocal()) return;
      const detail = (e as CustomEvent<BotWebPopupPayload>).detail;
      if (detail) addIncomingNotificationToFeed(detail);
    };
    const onToast = (e: Event) => {
      if (!isBotWebNotifyAcceptedLocal()) return;
      const detail = (e as CustomEvent<BotWebPopupPayload>).detail;
      if (!detail) return;
      setToastQueue((prev) => {
        if (prev.some((item) => item.id === detail.id)) return prev;
        return [...prev, detail].slice(-3);
      });
    };
    const onClearToasts = () => {
      setToastQueue([]);
      releaseFloatingDialogSlot(ALERT_TOAST_SLOT_ID);
    };

    window.addEventListener('pv-notification-incoming', onIncoming);
    window.addEventListener('pv-bot-popup-toast', onToast);
    window.addEventListener(CLEAR_TOASTS_EVENT, onClearToasts);
    return () => {
      window.removeEventListener('pv-notification-incoming', onIncoming);
      window.removeEventListener('pv-bot-popup-toast', onToast);
      window.removeEventListener(CLEAR_TOASTS_EVENT, onClearToasts);
    };
  }, []);

  const headToast = notifyAccepted && toastQueue.length > 0 ? toastQueue[0] : null;

  useEffect(() => {
    if (headToast) {
      requestFloatingDialogSlot(ALERT_TOAST_SLOT_ID, 'ALERT_TOAST');
    } else {
      releaseFloatingDialogSlot(ALERT_TOAST_SLOT_ID);
    }
  }, [headToast]);

  const canRenderToast =
    Boolean(headToast) && isFloatingDialogSlotActive(ALERT_TOAST_SLOT_ID);
  const canRenderPermissionPrompt =
    wantsPermissionPrompt &&
    !notifyAccepted &&
    isFloatingDialogSlotActive(NOTIFY_PROMPT_SLOT_ID);

  useEffect(() => {
    if (!canRenderToast || !headToast) return;
    const t = window.setTimeout(() => {
      setToastQueue((prev) => prev.slice(1));
      releaseFloatingDialogSlot(ALERT_TOAST_SLOT_ID);
    }, 4500);
    return () => window.clearTimeout(t);
  }, [canRenderToast, headToast]);

  // Chỉ kết nối đồng bộ & lắng nghe SMART_BOT_NOTIFICATION khi người dùng ĐÃ BẬT thông báo
  useEffect(() => {
    if (!sessionSig || !notifyAccepted) return;

    const summary = getActiveCookieSessionSummary();
    if (!summary.hasAnyActiveSession) return;

    const idleSyncTimer = window.setTimeout(() => {
      if (!isBotWebNotifyAcceptedLocal()) return;
      bindSubscriptionsForActiveCookieSessions().catch(() => {});
      syncUnreadNotificationsOnceForSession(false).catch(() => {});
    }, 280);

    const socket = acquireSharedSocket();

    const joinActiveRooms = () => {
      if (summary.ownerUserId) {
        socket.emit('JOIN_DEAL_ROOM', {
          userId: summary.ownerUserId,
          viewerRole: 'OWNER',
          isFocused: false,
        });
      }
      for (const roomCode of summary.clientRoomCodes) {
        socket.emit('JOIN_DEAL_ROOM', {
          roomCode,
          viewerRole: 'CLIENT',
          isFocused: false,
        });
      }
    };

    const onUserEvent = (evt: any) => {
      if (
        isBotWebNotifyAcceptedLocal() &&
        evt?.eventType === 'SMART_BOT_NOTIFICATION' &&
        evt?.notification
      ) {
        void triggerBotWebAndOsNotification(evt.notification);
      }
    };

    const onDealEvent = (evt: any) => {
      if (
        isBotWebNotifyAcceptedLocal() &&
        evt?.eventType === 'SMART_BOT_NOTIFICATION' &&
        evt?.notification?.targetRole === 'CLIENT'
      ) {
        void triggerBotWebAndOsNotification(evt.notification);
      }
    };

    if (socket.connected) joinActiveRooms();
    socket.on('connect', joinActiveRooms);
    socket.on('USER_EVENT', onUserEvent);
    socket.on('DEAL_EVENT', onDealEvent);

    return () => {
      window.clearTimeout(idleSyncTimer);
      socket.off('connect', joinActiveRooms);
      socket.off('USER_EVENT', onUserEvent);
      socket.off('DEAL_EVENT', onDealEvent);
      releaseSharedSocket();
    };
  }, [sessionSig, notifyAccepted]);

  const handleAllowNotifications = () => {
    setWantsPermissionPrompt(false);
    releaseFloatingDialogSlot(NOTIFY_PROMPT_SLOT_ID);
    void requestAndEnableDeviceNotifications();
  };

  const handleSnoozePrompt = () => {
    setWantsPermissionPrompt(false);
    releaseFloatingDialogSlot(NOTIFY_PROMPT_SLOT_ID);
    snoozeNotifyPromptCookie();
    window.dispatchEvent(new Event(FEED_UPDATED_EVENT));
  };

  const dismissCurrentToast = () => {
    setToastQueue((prev) => prev.slice(1));
    releaseFloatingDialogSlot(ALERT_TOAST_SLOT_ID);
  };

  return (
    <>
      {canRenderPermissionPrompt && (
        <div
          role="region"
          aria-label="Xác nhận bật thông báo thiết bị"
          className="fixed inset-x-3 top-16 z-[65] mx-auto max-w-[360px] rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-lg dark:border-[#25283E] dark:bg-[#151824] sm:inset-x-auto sm:right-5 sm:top-18 sm:mx-0"
        >
          <div className="flex items-start gap-3">
            <NotificationCuteIcon category="PROMPT" size="md" />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[13px] font-bold leading-snug text-[#0F172A] dark:text-[#F5F6FA]">
                  Bật thông báo từ PactVault?
                </p>
                <button
                  type="button"
                  onClick={handleSnoozePrompt}
                  aria-label="Để sau"
                  className="-mr-1 -mt-0.5 rounded-md p-1 text-[#94A3B8] hover:bg-[#F1F5F9] hover:text-[#475569] dark:hover:bg-[#1E2436]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1 text-[11.5px] leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                Nhận chuông báo ngắn gọn tới thiết bị khi có tin nhắn chưa đọc hoặc cập nhật tiến độ dự án.
              </p>

              <div className="mt-2.5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleSnoozePrompt}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-[#64748B] transition hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1E2436]"
                >
                  Để sau
                </button>
                <button
                  type="button"
                  onClick={handleAllowNotifications}
                  className="rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1D4ED8] active:scale-[0.98]"
                >
                  Cho phép
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {canRenderToast && headToast && (
        <div
          role="alert"
          onClick={() => {
            const target = headToast.deepLinkPath;
            dismissCurrentToast();
            void markAllActiveSessionNotificationsRead();
            if (target) router.push(target);
          }}
          className="fixed left-1/2 top-4 z-[70] w-[356px] max-w-[calc(100vw-1.5rem)] -translate-x-1/2 cursor-pointer overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white text-xs text-[#0F172A] shadow-lg dark:border-[#25283E] dark:bg-[#151824] dark:text-[#F5F6FA]"
        >
          <div className="flex items-start gap-3 p-3">
            <NotificationCuteIcon category={headToast.category} size="md" />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-[12.5px] font-bold leading-snug text-[#0F172A] dark:text-[#F5F6FA]">
                {headToast.title}
              </p>
              <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                {headToast.body}
              </p>
            </div>
            <button
              type="button"
              aria-label="Đóng thông báo"
              onClick={(e) => {
                e.stopPropagation();
                dismissCurrentToast();
              }}
              className="rounded-md p-1 text-[#94A3B8] hover:bg-[#F1F5F9] hover:text-[#334155] dark:hover:bg-[#1E2436]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="h-0.5 w-full bg-[#F1F5F9] dark:bg-[#1E2233]">
            <div
              className="lp-progress h-full bg-[#2563EB]"
              style={{ animationDuration: '4500ms' }}
            />
          </div>
        </div>
      )}
    </>
  );
}
