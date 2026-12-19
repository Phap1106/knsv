'use client';

import {
  hasNotifyConsentCookie,
  setNotifyConsentCookie,
} from './session';

export interface BotWebPopupPayload {
  id: string;
  title: string;
  body: string;
  category?: string;
  targetRole?: 'OWNER' | 'CLIENT';
  deepLinkPath?: string;
  roomCode?: string;
  priority?: 'NORMAL' | 'CRITICAL';
  isRead?: boolean;
  createdAt?: string;
}

const OPT_IN_STORAGE_KEY = 'pv_bot_web_notify_accepted';
const SOUND_STORAGE_KEY = 'pv_bot_web_sound_enabled';

let sharedAudioCtx: AudioContext | null = null;
let originalDocTitle: string | null = null;
let titleResetRegistered = false;
const seenNotificationIds = new Set<string>();

export function resolveCuteNotificationIconPath(category?: string): string {
  if (
    category === 'PAYMENT_UNLOCKED' ||
    category === 'PREVIEW_ACCEPTED' ||
    category === 'CONTRACT_APPROVED'
  ) {
    return '/icon_bot/laugh-emoji-svgrepo-com.svg';
  }
  if (category === 'REVISION_REQUESTED') {
    return '/icon_bot/sad-emoji-svgrepo-com.svg';
  }
  return '/icon_bot/smiling-emoji-svgrepo-com.svg';
}

export function isBotWebNotifyAcceptedLocal(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    hasNotifyConsentCookie() ||
    localStorage.getItem(OPT_IN_STORAGE_KEY) === '1'
  );
}

export function setBotWebNotifyAcceptedLocal(accepted: boolean) {
  if (typeof window === 'undefined') return;
  if (accepted) {
    localStorage.setItem(OPT_IN_STORAGE_KEY, '1');
  } else {
    localStorage.removeItem(OPT_IN_STORAGE_KEY);
  }
  setNotifyConsentCookie(accepted);
}

export function isBotSoundEnabledLocal(): boolean {
  if (typeof window === 'undefined') return true;
  return localStorage.getItem(SOUND_STORAGE_KEY) !== '0';
}

export function setBotSoundEnabledLocal(enabled: boolean) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(SOUND_STORAGE_KEY, enabled ? '1' : '0');
}

/**
 * Chuông báo đơn giản, nhẹ nhàng và tiết kiệm CPU bằng Web Audio API (2 nốt sine ngắn 0.45s).
 */
export function playBotNotificationBellChime(forcePlay = false) {
  if (typeof window === 'undefined') return;
  if (!isBotWebNotifyAcceptedLocal()) return;
  if (!forcePlay && !isBotSoundEnabledLocal()) return;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }

    const ctx = sharedAudioCtx;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(880, now);
    gain1.gain.setValueAtTime(0.001, now);
    gain1.gain.exponentialRampToValueAtTime(0.16, now + 0.015);
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.25);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1174.66, now + 0.1);
    gain2.gain.setValueAtTime(0.001, now + 0.1);
    gain2.gain.exponentialRampToValueAtTime(0.19, now + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.1);
    osc2.stop(now + 0.47);
  } catch {
    // Trình duyệt chặn autoplay trước tương tác đầu tiên
  }
}

function registerTitleRestoreOnce() {
  if (typeof window === 'undefined' || titleResetRegistered) return;
  titleResetRegistered = true;

  const restore = () => {
    if (!document.hidden && originalDocTitle) {
      document.title = originalDocTitle;
      originalDocTitle = null;
    }
  };
  window.addEventListener('focus', restore);
  document.addEventListener('visibilitychange', restore);
}

function isActivelyReadingSameChat(payload: BotWebPopupPayload): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  if (payload.category !== 'CHAT_MESSAGE') return false;
  if (document.visibilityState !== 'visible' || !document.hasFocus()) {
    return false;
  }
  const path = window.location.pathname || '';
  if (payload.targetRole === 'CLIENT' && payload.roomCode) {
    return path === `/room/${payload.roomCode}/chat`;
  }
  if (payload.targetRole === 'OWNER') {
    return path.startsWith('/dashboard/messages');
  }
  return false;
}

export function markNotificationIdSeen(id?: string): boolean {
  if (!id) return false;
  if (seenNotificationIds.has(id)) return true;
  if (seenNotificationIds.size >= 50) {
    const oldest = seenNotificationIds.values().next().value;
    if (oldest) seenNotificationIds.delete(oldest);
  }
  seenNotificationIds.add(id);
  return false;
}

/**
 * Hiển thị thông báo ngắn gọn kèm tiếng chuông nhẹ & đẩy thông báo ra thiết bị (OS Notification)
 * cho các tin nhắn chưa đọc và cập nhật tiến độ dự án.
 */
export async function triggerBotWebAndOsNotification(
  payload: BotWebPopupPayload,
  options: { forceOsPopup?: boolean; skipDedupe?: boolean } = {},
) {
  if (typeof window === 'undefined') return;
  // Quy tắc nghiêm ngặt: Chưa bật thông báo -> tuyệt đối không hiện Toast, không phát chuông, không hiện badge thông báo
  if (!isBotWebNotifyAcceptedLocal()) return;
  if (!options.skipDedupe && markNotificationIdSeen(payload.id)) return;

  // 1. Luôn cập nhật ngay vào Chuông thông báo trong ứng dụng
  window.dispatchEvent(
    new CustomEvent('pv-notification-incoming', { detail: payload }),
  );

  if (!options.forceOsPopup && isActivelyReadingSameChat(payload)) return;

  // 2. Luôn hiển thị Popup Toast tự động nổi trong phiên Web kèm chuông báo nhẹ
  playBotNotificationBellChime(Boolean(options.forceOsPopup));

  window.dispatchEvent(
    new CustomEvent('pv-bot-popup-toast', { detail: payload }),
  );

  registerTitleRestoreOnce();
  const isBackgroundTab =
    document.visibilityState === 'hidden' || !document.hasFocus();

  if (isBackgroundTab) {
    if (!originalDocTitle) originalDocTitle = document.title;
    document.title = `(1) ${payload.title}`;
  }

  // 3. Nếu người dùng đã cấp quyền OS Notification cho trình duyệt/thiết bị -> đẩy thêm thông báo hệ điều hành
  if (
    'Notification' in window &&
    Notification.permission === 'granted' &&
    (isBotWebNotifyAcceptedLocal() || options.forceOsPopup) &&
    (isBackgroundTab || options.forceOsPopup || payload.priority === 'CRITICAL')
  ) {
    const targetUrl = payload.deepLinkPath || window.location.pathname;
    const iconUrl = resolveCuteNotificationIconPath(payload.category);
    const notifOptions: NotificationOptions = {
      body: payload.body,
      icon: iconUrl,
      badge: '/icon.svg',
      tag: payload.roomCode ? `pv-room-${payload.roomCode}` : `pv-${payload.id}`,
    };

    try {
      const n = new Notification(payload.title, notifOptions);
      n.onclick = () => {
        window.focus();
        if (
          payload.deepLinkPath &&
          window.location.pathname !== payload.deepLinkPath
        ) {
          window.location.href = payload.deepLinkPath;
        }
        n.close();
      };
    } catch {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker
          .getRegistration('/sw.js')
          .then((reg) => {
            if (reg) {
              return reg.showNotification(payload.title, {
                ...notifOptions,
                data: { url: targetUrl },
              });
            }
          })
          .catch(() => {});
      }
    }
  }
}
