'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck, Volume2, VolumeX } from 'lucide-react';
import NotificationCuteIcon from './NotificationCuteIcon';
import {
  BotWebPopupPayload,
  isBotSoundEnabledLocal,
  isBotWebNotifyAcceptedLocal,
  playBotNotificationBellChime,
  setBotSoundEnabledLocal,
  triggerBotWebAndOsNotification,
} from '@/lib/bot-web-alert.util';
import {
  disableDeviceNotifications,
  FEED_UPDATED_EVENT,
  getNotificationFeedSnapshot,
  markAllActiveSessionNotificationsRead,
  requestAndEnableDeviceNotifications,
} from '@/lib/notification-center.util';
import { formatTimeShort } from '@/lib/format';
import { SESSION_CHANGED_EVENT } from '@/lib/session';

interface SimpleNotificationBellProps {
  extraDotAlert?: boolean;
  extraAlertNode?: React.ReactNode;
  align?: 'right' | 'left';
}

/**
 * Chuông thông báo đơn giản, gọn nhẹ dùng chung cho cả Freelancer và Khách hàng trên Desktop/Tablet/Mobile.
 */
export default function SimpleNotificationBell({
  extraDotAlert = false,
  extraAlertNode,
  align = 'right',
}: SimpleNotificationBellProps) {
  const router = useRouter();
  const wrapRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [ringing, setRinging] = useState(false);
  const [items, setItems] = useState<BotWebPopupPayload[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [accepted, setAccepted] = useState(false);
  const [soundOn, setSoundOn] = useState(true);

  useEffect(() => {
    const syncState = () => {
      const isAcc = isBotWebNotifyAcceptedLocal();
      setAccepted(isAcc);
      setSoundOn(isBotSoundEnabledLocal());
      if (!isAcc) {
        setItems([]);
        setUnreadCount(0);
        return;
      }
      const snap = getNotificationFeedSnapshot();
      setItems(snap.items);
      setUnreadCount(snap.unreadCount);
    };

    const onIncoming = () => {
      if (!isBotWebNotifyAcceptedLocal()) return;
      syncState();
      setRinging(true);
      setTimeout(() => setRinging(false), 700);
    };

    syncState();
    window.addEventListener(FEED_UPDATED_EVENT, syncState);
    window.addEventListener(SESSION_CHANGED_EVENT, syncState);
    window.addEventListener('pv-notification-incoming', onIncoming);
    return () => {
      window.removeEventListener(FEED_UPDATED_EVENT, syncState);
      window.removeEventListener(SESSION_CHANGED_EVENT, syncState);
      window.removeEventListener('pv-notification-incoming', onIncoming);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent | TouchEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('touchstart', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const handleSendTestAlert = async () => {
    setOpen(false);
    await triggerBotWebAndOsNotification(
      {
        id: `test-alert-${Date.now()}`,
        category: 'PAYMENT_UNLOCKED',
        priority: 'CRITICAL',
        title: 'Thông báo tự động từ PactVault Bot ✓ AI',
        body: 'Chuông báo & Toast tự động đang hoạt động sẵn sàng cho phiên làm việc của bạn!',
      },
      { forceOsPopup: true, skipDedupe: true },
    );
  };
  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setBotSoundEnabledLocal(next);
    if (next) playBotNotificationBellChime(true);
  };

  const handleEnableDevice = () => {
    setAccepted(true);
    setSoundOn(true);
    void requestAndEnableDeviceNotifications();
  };

  const handleDisableDevice = () => {
    setAccepted(false);
    disableDeviceNotifications();
  };

  const handleSelectNotification = async (item: BotWebPopupPayload) => {
    setOpen(false);
    await markAllActiveSessionNotificationsRead();
    if (item.deepLinkPath) {
      router.push(item.deepLinkPath);
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Chuông thông báo"
        title="Thông báo tin nhắn & tiến độ"
        className="relative inline-flex items-center justify-center rounded-lg p-1.5 text-[#64748B] transition hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1B1F30] dark:hover:text-[#F5F6FA] sm:p-2"
      >
        <Bell
          className={`h-4 w-4 transition-transform ${
            ringing ? 'scale-110 -rotate-12 text-[#2563EB]' : ''
          }`}
        />
        {accepted && unreadCount > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 inline-flex min-w-[16px] items-center justify-center rounded-full bg-[#EF4444] px-1 py-0.5 font-mono text-[9.5px] font-bold leading-none text-white ring-2 ring-white dark:ring-[#0B0C10]">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        ) : accepted && extraDotAlert ? (
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#2563EB]" />
        ) : null}
      </button>

      {open && (
        <div
          className={`fixed inset-x-3 top-15 z-[110] overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white text-xs shadow-2xl dark:border-[#2A314A] dark:bg-[#151824] sm:absolute sm:inset-x-auto sm:top-full sm:mt-2 sm:w-80 ${
            align === 'left' ? 'sm:left-0' : 'sm:right-0'
          }`}
        >
          <div className="flex items-center justify-between border-b border-[#EAECF0] px-3.5 py-2.5 dark:border-[#23273A]">
            <span className="text-[13px] font-bold text-[#0F172A] dark:text-[#F5F6FA]">
              Thông báo {accepted && unreadCount > 0 ? `(${unreadCount})` : ''}
            </span>

            {accepted && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSendTestAlert}
                  title="Kiểm tra thông báo nổi & chuông báo"
                  className="rounded-md px-1.5 py-1 text-[11px] font-medium text-[#2563EB] hover:bg-[#EFF6FF] dark:text-[#60A5FA] dark:hover:bg-[#1B1F30]"
                >
                  Thử báo
                </button>

                <button
                  type="button"
                  onClick={handleToggleSound}
                  title={soundOn ? 'Đang bật âm chuông' : 'Đang tắt âm chuông'}
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-medium text-[#475569] hover:bg-[#F1F5F9] dark:text-[#CBD5E1] dark:hover:bg-[#1B1F30]"
                >
                  {soundOn ? (
                    <>
                      <Volume2 className="h-3.5 w-3.5 text-[#2563EB]" />
                      <span>Chuông</span>
                    </>
                  ) : (
                    <>
                      <VolumeX className="h-3.5 w-3.5 text-[#94A3B8]" />
                      <span>Tắt âm</span>
                    </>
                  )}
                </button>

                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => markAllActiveSessionNotificationsRead()}
                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-semibold text-[#2563EB] hover:bg-[#EFF6FF] dark:text-[#60A5FA]"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    <span>Đã đọc</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-b border-[#EAECF0] bg-[#F8FAFC] px-3.5 py-2 dark:border-[#23273A] dark:bg-[#11131B]">
            {accepted ? (
              <>
                <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[#475569] dark:text-[#CBD5E1]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" />
                  <span>Thông báo thiết bị: Đang bật</span>
                </span>
                <button
                  type="button"
                  onClick={handleDisableDevice}
                  className="shrink-0 whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-medium text-[#64748B] transition hover:bg-[#E2E8F0]/70 hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1E2436] dark:hover:text-[#F5F6FA]"
                >
                  Tắt
                </button>
              </>
            ) : (
              <>
                <span className="text-[11.5px] text-[#475569] dark:text-[#CBD5E1]">
                  Nhận thông báo đẩy tới thiết bị
                </span>
                <button
                  type="button"
                  onClick={handleEnableDevice}
                  className="shrink-0 whitespace-nowrap rounded-lg bg-[#2563EB] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#1D4ED8]"
                >
                  Bật ngay
                </button>
              </>
            )}
          </div>

          {extraAlertNode && (
            <div className="border-b border-[#EAECF0] p-2.5 dark:border-[#23273A]">
              {extraAlertNode}
            </div>
          )}

          {!accepted ? (
            <div className="flex flex-col items-center justify-center px-4 py-7 text-center">
              <NotificationCuteIcon category="PROMPT" size="md" />
              <p className="mt-2.5 text-xs font-semibold text-[#0F172A] dark:text-[#F5F6FA]">
                Thông báo đang tắt
              </p>
              <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Bấm &ldquo;Bật ngay&rdquo; phía trên để bắt đầu nhận thông báo khi có tin nhắn mới hoặc cập nhật dự án.
              </p>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-7 text-center">
              <NotificationCuteIcon category="CHAT_MESSAGE" size="md" />
              <p className="mt-2.5 text-xs font-semibold text-[#0F172A] dark:text-[#F5F6FA]">
                Chưa có thông báo chưa đọc
              </p>
              <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Tin nhắn mới và cập nhật tiến độ dự án sẽ hiển thị gọn tại đây.
              </p>
            </div>
          ) : (
            <div className="max-h-72 divide-y divide-[#F1F5F9] overflow-y-auto dark:divide-[#1E2233]">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNotification(item)}
                  className={`flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left transition hover:bg-[#F8FAFC] dark:hover:bg-[#1B1F30] ${
                    !item.isRead ? 'bg-[#EFF6FF]/45 dark:bg-[#172554]/25' : ''
                  }`}
                >
                  <NotificationCuteIcon category={item.category} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-1.5">
                      <p className="line-clamp-2 text-xs font-semibold leading-snug text-[#0F172A] dark:text-[#F5F6FA]">
                        {item.title}
                      </p>
                      {!item.isRead && (
                        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#2563EB]" />
                      )}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
                      {item.body}
                    </p>
                    {item.createdAt && (
                      <p className="mt-1 font-mono text-[10px] text-[#94A3B8]">
                        {formatTimeShort(item.createdAt)}
                        {item.roomCode ? ` · Phòng #${item.roomCode}` : ''}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
