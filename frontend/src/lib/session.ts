import { UserProfile } from './types';

const TOKEN_KEY = 'pactvault_token';
const USER_KEY = 'pactvault_user';
const PARTICIPANT_KEY = 'pv_participant_key';

const OWNER_SESSION_COOKIE = 'pv_owner_session';
const OWNER_UID_COOKIE = 'pv_owner_uid';
const CLIENT_ROOMS_COOKIE = 'pv_client_rooms';
const NOTIFY_CONSENT_COOKIE = 'pv_notify_consent';
const NOTIFY_SNOOZE_COOKIE = 'pv_notify_snooze';

export const SESSION_CHANGED_EVENT = 'pv-session-changed';

function writeCookie(name: string, value: string, maxAgeSec: number) {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=${encodeURIComponent(
    value,
  )}; Path=/; Max-Age=${maxAgeSec}; SameSite=Lax`;
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const target = `${name}=`;
  const parts = document.cookie ? document.cookie.split(';') : [];
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(target)) {
      return decodeURIComponent(trimmed.slice(target.length));
    }
  }
  return null;
}

function emitSessionChanged() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(SESSION_CHANGED_EVENT));
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  const tok = localStorage.getItem(TOKEN_KEY);
  if (tok && !readCookie(OWNER_SESSION_COOKIE)) {
    const u = getCachedUser();
    writeCookie(OWNER_SESSION_COOKIE, '1', 7 * 24 * 3600);
    if (u?.id) writeCookie(OWNER_UID_COOKIE, u.id, 7 * 24 * 3600);
  }
  return tok;
}

export function setAuthSession(token: string, user: UserProfile) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  writeCookie(OWNER_SESSION_COOKIE, '1', 7 * 24 * 3600);
  if (user?.id) writeCookie(OWNER_UID_COOKIE, user.id, 7 * 24 * 3600);
  emitSessionChanged();
}

export function updateCachedUser(user: UserProfile) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  if (user?.id) writeCookie(OWNER_UID_COOKIE, user.id, 7 * 24 * 3600);
}

export function getCachedUser(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearAuthSession() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  writeCookie(OWNER_SESSION_COOKIE, '', 0);
  writeCookie(OWNER_UID_COOKIE, '', 0);
  emitSessionChanged();
}

export function getOrCreateParticipantKey(): string {
  if (typeof window === 'undefined') return '';
  const existing = localStorage.getItem(PARTICIPANT_KEY);
  if (existing && existing.length >= 16) return existing;

  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const key = `pk_${hex}`;
  localStorage.setItem(PARTICIPANT_KEY, key);
  return key;
}

export function getActiveClientRoomCodes(): string[] {
  const fromCookie = (readCookie(CLIENT_ROOMS_COOKIE) || '')
    .split(',')
    .map((c) => c.trim())
    .filter((c) => /^\d{6}$/.test(c));
  return Array.from(new Set(fromCookie));
}

function saveActiveClientRoomCodes(codes: string[]) {
  const unique = Array.from(
    new Set(codes.filter((c) => /^\d{6}$/.test(c))),
  ).slice(-6);
  if (unique.length === 0) {
    writeCookie(CLIENT_ROOMS_COOKIE, '', 0);
  } else {
    writeCookie(CLIENT_ROOMS_COOKIE, unique.join(','), 7 * 24 * 3600);
  }
}

export function getRoomGuestToken(roomCode: string): string | null {
  if (typeof window === 'undefined') return null;
  const key = `pv_room_token_${roomCode}`;
  const localVal = localStorage.getItem(key);
  if (localVal) return localVal;
  const sessionVal = sessionStorage.getItem(key);
  if (sessionVal) {
    localStorage.setItem(key, sessionVal);
    const active = getActiveClientRoomCodes();
    if (!active.includes(roomCode)) {
      saveActiveClientRoomCodes([...active, roomCode]);
    }
  }
  return sessionVal;
}

export function setRoomGuestToken(roomCode: string, token: string) {
  if (typeof window === 'undefined') return;
  const key = `pv_room_token_${roomCode}`;
  localStorage.setItem(key, token);
  sessionStorage.setItem(key, token);
  saveActiveClientRoomCodes([...getActiveClientRoomCodes(), roomCode]);
  emitSessionChanged();
}

export function clearRoomGuestToken(roomCode: string) {
  if (typeof window === 'undefined') return;
  const key = `pv_room_token_${roomCode}`;
  localStorage.removeItem(key);
  sessionStorage.removeItem(key);
  saveActiveClientRoomCodes(
    getActiveClientRoomCodes().filter((c) => c !== roomCode),
  );
  emitSessionChanged();
}

export function getSavedGuestName(roomCode: string): string {
  if (typeof window === 'undefined') return '';
  const key = `pv_guest_name_${roomCode}`;
  return localStorage.getItem(key) || sessionStorage.getItem(key) || '';
}

export function setSavedGuestName(roomCode: string, name: string) {
  if (typeof window === 'undefined') return;
  const key = `pv_guest_name_${roomCode}`;
  localStorage.setItem(key, name);
  sessionStorage.setItem(key, name);
}

/** Kiểm tra nhanh O(1) qua Cookie xem thiết bị đang có phiên Freelancer hoặc Khách hàng còn hoạt động không. */
export function getActiveCookieSessionSummary(): {
  hasOwnerCookie: boolean;
  ownerUserId: string | null;
  clientRoomCodes: string[];
  hasAnyActiveSession: boolean;
} {
  const hasOwnerToken = Boolean(getAuthToken());
  const ownerUid = hasOwnerToken
    ? readCookie(OWNER_UID_COOKIE) || getCachedUser()?.id || null
    : null;
  const clientRoomCodes = getActiveClientRoomCodes().filter((code) =>
    Boolean(
      typeof window !== 'undefined' &&
        (localStorage.getItem(`pv_room_token_${code}`) ||
          sessionStorage.getItem(`pv_room_token_${code}`)),
    ),
  );

  return {
    hasOwnerCookie: Boolean(hasOwnerToken && ownerUid),
    ownerUserId: ownerUid,
    clientRoomCodes,
    hasAnyActiveSession: Boolean(
      (hasOwnerToken && ownerUid) || clientRoomCodes.length > 0,
    ),
  };
}

export function hasNotifyConsentCookie(): boolean {
  return readCookie(NOTIFY_CONSENT_COOKIE) === 'granted';
}

export function setNotifyConsentCookie(granted: boolean) {
  if (granted) {
    writeCookie(NOTIFY_CONSENT_COOKIE, 'granted', 365 * 24 * 3600);
    writeCookie(NOTIFY_SNOOZE_COOKIE, '', 0);
  } else {
    writeCookie(NOTIFY_CONSENT_COOKIE, '', 0);
    writeCookie(NOTIFY_SNOOZE_COOKIE, '', 0);
  }
}

export function isNotifyPromptSnoozedCookie(): boolean {
  return readCookie(NOTIFY_SNOOZE_COOKIE) === '1';
}

export function snoozeNotifyPromptCookie() {
  writeCookie(NOTIFY_SNOOZE_COOKIE, '1', 24 * 3600);
}
