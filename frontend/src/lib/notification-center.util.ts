'use client';

import { apiFetch } from './http';
import {
  BotWebPopupPayload,
  isBotWebNotifyAcceptedLocal,
  playBotNotificationBellChime,
  setBotSoundEnabledLocal,
  setBotWebNotifyAcceptedLocal,
  triggerBotWebAndOsNotification,
} from './bot-web-alert.util';
import {
  getActiveCookieSessionSummary,
  getRoomGuestToken,
} from './session';

export const FEED_UPDATED_EVENT = 'pv-notification-feed-updated';
const LAST_CATCHUP_KEY = 'pv_last_catchup_notif_id';

let feedItems: BotWebPopupPayload[] = [];
let unreadTotal = 0;
let lastSyncedSignature = '';
let inflightSync: Promise<void> | null = null;
let lastBoundSubSignature = '';

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(fallback), ms);
    promise
      .then((val) => {
        window.clearTimeout(timer);
        resolve(val);
      })
      .catch(() => {
        window.clearTimeout(timer);
        resolve(fallback);
      });
  });
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = typeof window !== 'undefined' ? window.atob(base64) : '';
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function emitFeedUpdated() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(FEED_UPDATED_EVENT));
}

export const CLEAR_TOASTS_EVENT = 'pv-clear-all-toasts';

export function getNotificationFeedSnapshot(): {
  items: BotWebPopupPayload[];
  unreadCount: number;
} {
  if (!isBotWebNotifyAcceptedLocal()) {
    return { items: [], unreadCount: 0 };
  }
  return { items: feedItems, unreadCount: unreadTotal };
}

export function addIncomingNotificationToFeed(item: BotWebPopupPayload) {
  if (!isBotWebNotifyAcceptedLocal()) return;
  const exists = feedItems.some((x) => x.id === item.id);
  if (exists) return;
  const normalized: BotWebPopupPayload = {
    ...item,
    isRead: false,
    createdAt: item.createdAt || new Date().toISOString(),
  };
  feedItems = [normalized, ...feedItems].slice(0, 20);
  unreadTotal = feedItems.filter((x) => !x.isRead).length;
  emitFeedUpdated();
}

/**
 * Thử lấy Web Push Subscription chạy ngầm có giới hạn thời gian 1.5s — tuyệt đối không bao giờ treo giao diện
 * trên localhost, trình duyệt nhúng (WebView) hoặc mạng chặn FCM.
 */
async function tryResolvePushSubscriptionBackground(): Promise<any | null> {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    Notification.permission !== 'granted' ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    return null;
  }
  return withTimeout(
    (async () => {
      const reg = await navigator.serviceWorker.register('/sw.js');
      const existing = await reg.pushManager.getSubscription();
      if (existing) return existing.toJSON();

      const keyRes = await apiFetch<{ vapidPublicKey: string }>(
        '/api/public/notifications/vapid-public-key',
      );
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(
          keyRes.vapidPublicKey,
        ) as unknown as BufferSource,
      });
      return sub.toJSON();
    })(),
    1500,
    null,
  );
}

/**
 * Gắn đăng ký nhận thông báo chạy ngầm nhẹ nhàng, chống gọi lặp lại trên cùng một chữ ký phiên.
 */
export async function bindSubscriptionsForActiveCookieSessions(
  precomputedPushSub?: any | null,
  force = false,
) {
  const summary = getActiveCookieSessionSummary();
  if (!summary.hasAnyActiveSession) return;

  const sig = `${summary.ownerUserId || ''}|${summary.clientRoomCodes.join(',')}|${Boolean(precomputedPushSub)}`;
  if (!force && sig === lastBoundSubSignature) return;
  lastBoundSubSignature = sig;

  const payload = precomputedPushSub
    ? { channelType: 'WEB_PUSH', pushSubscription: precomputedPushSub }
    : { channelType: 'IN_APP' };

  const tasks: Promise<unknown>[] = [];

  if (summary.hasOwnerCookie) {
    tasks.push(
      apiFetch('/api/notifications/owner/subscribe', {
        method: 'POST',
        body: JSON.stringify(payload),
      }).catch(() => null),
    );
  }

  for (const code of summary.clientRoomCodes) {
    const roomToken = getRoomGuestToken(code);
    if (!roomToken) continue;
    tasks.push(
      apiFetch(`/api/public/rooms/${code}/notifications/subscribe`, {
        method: 'POST',
        headers: { 'x-room-token': roomToken },
        body: JSON.stringify(payload),
      }).catch(() => null),
    );
  }

  await Promise.all(tasks);
}

/**
 * Kích hoạt thông báo tức thì < 10ms (Không bao giờ treo nút "Đang bật..."):
 * 1. Lưu trạng thái đồng ý & phát âm báo xác nhận ngay lập tức trên luồng chính.
 * 2. Xin quyền OS Notification & đăng ký Web Push hoàn toàn chạy ngầm có timeout 1.5s bảo vệ.
 */
export function requestAndEnableDeviceNotifications(options?: {
  welcomeRoomCode?: string;
}): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);

  // Bước 1: Hoàn tất tức thì (0ms) để UI đóng popup mượt ngay lập tức
  setBotSoundEnabledLocal(true);
  setBotWebNotifyAcceptedLocal(true);
  playBotNotificationBellChime(true);
  emitFeedUpdated();

  triggerBotWebAndOsNotification(
    {
      id: `welcome-${Date.now()}`,
      category: 'PROMPT',
      title: options?.welcomeRoomCode
        ? `Đã bật chuông báo cho Phòng #${options.welcomeRoomCode}`
        : 'Đã bật chuông thông báo PactVault',
      body: 'Thông báo tin nhắn chưa đọc và tiến độ dự án sẽ hiển thị gọn nhẹ cho phiên của bạn.',
      roomCode: options?.welcomeRoomCode,
    },
    { forceOsPopup: false, skipDedupe: true },
  ).catch(() => {});

  // Bước 2: Chạy ngầm không chặn UI (Non-blocking background task)
  void (async () => {
    try {
      await bindSubscriptionsForActiveCookieSessions(null, true);

      if ('Notification' in window && Notification.permission === 'default') {
        await withTimeout(
          Promise.resolve(Notification.requestPermission()),
          2500,
          'default' as NotificationPermission,
        );
      }

      if ('Notification' in window && Notification.permission === 'granted') {
        const pushJson = await tryResolvePushSubscriptionBackground();
        if (pushJson) {
          await bindSubscriptionsForActiveCookieSessions(pushJson, true);
        }
      }
    } catch {
      // Đã có kênh IN_APP + WebSocket hoạt động ổn định
    }
  })();

  return Promise.resolve(true);
}

export function disableDeviceNotifications() {
  if (typeof window === 'undefined') return;
  setBotWebNotifyAcceptedLocal(false);
  feedItems = [];
  unreadTotal = 0;
  lastSyncedSignature = '';
  lastBoundSubSignature = '';
  window.dispatchEvent(new Event(CLEAR_TOASTS_EVENT));
  emitFeedUpdated();
}

/**
 * Đồng bộ danh sách thông báo chưa đọc đúng 1 lần khi mở phiên (chỉ chạy khi người dùng ĐÃ BẬT thông báo).
 */
export async function syncUnreadNotificationsOnceForSession(force = false) {
  if (typeof window === 'undefined') return;
  if (!isBotWebNotifyAcceptedLocal()) {
    if (feedItems.length > 0 || unreadTotal > 0) {
      feedItems = [];
      unreadTotal = 0;
      lastSyncedSignature = '';
      emitFeedUpdated();
    }
    return;
  }
  const summary = getActiveCookieSessionSummary();
  if (!summary.hasAnyActiveSession) {
    if (feedItems.length > 0 || unreadTotal > 0) {
      feedItems = [];
      unreadTotal = 0;
      lastSyncedSignature = '';
      emitFeedUpdated();
    }
    return;
  }

  const sig = `${summary.ownerUserId || ''}|${summary.clientRoomCodes.join(',')}`;
  if (!force && sig === lastSyncedSignature) return;
  if (inflightSync) return inflightSync;

  lastSyncedSignature = sig;

  inflightSync = (async () => {
    try {
      const requests: Promise<any>[] = [];
      if (summary.hasOwnerCookie) {
        requests.push(
          apiFetch<any>('/api/notifications/owner/status').catch(() => null),
        );
      }
      for (const code of summary.clientRoomCodes) {
        const tok = getRoomGuestToken(code);
        if (!tok) continue;
        requests.push(
          apiFetch<any>(`/api/public/rooms/${code}/notifications/status`, {
            headers: { 'x-room-token': tok },
          }).catch(() => null),
        );
      }

      const responses = await Promise.all(requests);
      const dedupedMap = new Map<string, BotWebPopupPayload>();
      for (const res of responses) {
        if (Array.isArray(res?.recentNotifications)) {
          for (const item of res.recentNotifications) {
            if (item?.id && !dedupedMap.has(item.id)) {
              dedupedMap.set(item.id, item);
            }
          }
        }
      }

      feedItems = Array.from(dedupedMap.values())
        .sort(
          (a, b) =>
            new Date(b.createdAt || 0).getTime() -
            new Date(a.createdAt || 0).getTime(),
        )
        .slice(0, 20);
      unreadTotal = feedItems.filter((x) => !x.isRead).length;
      emitFeedUpdated();

      const unreadMilestoneOrMsg =
        feedItems.find((x) => !x.isRead && x.category !== 'CHAT_MESSAGE') ||
        feedItems.find((x) => !x.isRead);
      if (unreadMilestoneOrMsg && unreadMilestoneOrMsg.id) {
        const lastAlerted = sessionStorage.getItem(LAST_CATCHUP_KEY);
        if (lastAlerted !== unreadMilestoneOrMsg.id) {
          sessionStorage.setItem(LAST_CATCHUP_KEY, unreadMilestoneOrMsg.id);
          await triggerBotWebAndOsNotification(unreadMilestoneOrMsg, {
            forceOsPopup: false,
          });
        }
      }
    } finally {
      inflightSync = null;
    }
  })();

  return inflightSync;
}

export async function markAllActiveSessionNotificationsRead() {
  const summary = getActiveCookieSessionSummary();
  feedItems = feedItems.map((x) => ({ ...x, isRead: true }));
  unreadTotal = 0;
  emitFeedUpdated();

  const tasks: Promise<unknown>[] = [];
  if (summary.hasOwnerCookie) {
    tasks.push(
      apiFetch('/api/notifications/owner/read-all', { method: 'POST' }).catch(
        () => null,
      ),
    );
  }
  for (const code of summary.clientRoomCodes) {
    const tok = getRoomGuestToken(code);
    if (!tok) continue;
    tasks.push(
      apiFetch(`/api/public/rooms/${code}/notifications/read-all`, {
        method: 'POST',
        headers: { 'x-room-token': tok },
      }).catch(() => null),
    );
  }
  await Promise.all(tasks);
}
