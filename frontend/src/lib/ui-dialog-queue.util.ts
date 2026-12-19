'use client';

/**
 * Bộ điều phối hàng đợi hộp thoại nổi toàn cục (Single-Active Floating Overlay Queue):
 * - Đảm bảo tại mọi thời điểm chỉ có TỐI ĐA 01 hộp thoại nổi (Toast thông báo, Gợi ý Face ID, hoặc Hộp thoại xin quyền Chuông) xuất hiện trên màn hình.
 * - Có khoảng nghỉ 1.1s giữa 2 hộp thoại liên tiếp để giao diện Mobile (390x844) & Desktop luôn thoáng, không bao giờ đè chữ lên nhau.
 */

export type FloatingDialogSlotKind =
  | 'ALERT_TOAST'
  | 'FACEID_PROMPT'
  | 'NOTIFY_PROMPT';

interface QueuedSlotRequest {
  id: string;
  kind: FloatingDialogSlotKind;
  priority: number;
  createdAt: number;
}

const DIALOG_QUEUE_EVENT = 'pv-ui-dialog-queue-changed';
const COOLDOWN_MS = 1100;

const PRIORITY_BY_KIND: Record<FloatingDialogSlotKind, number> = {
  ALERT_TOAST: 30,
  FACEID_PROMPT: 20,
  NOTIFY_PROMPT: 10,
};

let activeSlot: QueuedSlotRequest | null = null;
let waitingQueue: QueuedSlotRequest[] = [];
let cooldownUntil = 0;
let cooldownTimer: number | null = null;

function notifySubscribers() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(DIALOG_QUEUE_EVENT));
}

function schedulePumpAfterCooldown() {
  if (typeof window === 'undefined') return;
  if (cooldownTimer !== null) return;
  const remaining = Math.max(0, cooldownUntil - Date.now());
  cooldownTimer = window.setTimeout(() => {
    cooldownTimer = null;
    pumpDialogQueue();
  }, remaining + 15);
}

function pumpDialogQueue() {
  if (activeSlot) return;
  if (waitingQueue.length === 0) return;

  const now = Date.now();
  if (now < cooldownUntil) {
    schedulePumpAfterCooldown();
    return;
  }

  waitingQueue.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return a.createdAt - b.createdAt;
  });

  activeSlot = waitingQueue.shift() || null;
  notifySubscribers();
}

export function requestFloatingDialogSlot(
  id: string,
  kind: FloatingDialogSlotKind,
): boolean {
  if (typeof window === 'undefined') return false;
  if (activeSlot?.id === id) return true;
  if (!waitingQueue.some((item) => item.id === id)) {
    waitingQueue.push({
      id,
      kind,
      priority: PRIORITY_BY_KIND[kind],
      createdAt: Date.now(),
    });
  }
  pumpDialogQueue();
  return activeSlot?.id === id;
}

export function releaseFloatingDialogSlot(id: string) {
  if (typeof window === 'undefined') return;
  let changed = false;

  if (activeSlot?.id === id) {
    activeSlot = null;
    cooldownUntil = Date.now() + COOLDOWN_MS;
    changed = true;
  }

  const beforeLen = waitingQueue.length;
  waitingQueue = waitingQueue.filter((item) => item.id !== id);
  if (waitingQueue.length !== beforeLen) {
    changed = true;
  }

  if (changed) {
    notifySubscribers();
    pumpDialogQueue();
  }
}

export function isFloatingDialogSlotActive(id: string): boolean {
  return activeSlot?.id === id;
}

export function getActiveFloatingDialogKind(): FloatingDialogSlotKind | null {
  return activeSlot?.kind || null;
}

export function subscribeFloatingDialogQueue(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(DIALOG_QUEUE_EVENT, listener);
  return () => window.removeEventListener(DIALOG_QUEUE_EVENT, listener);
}
