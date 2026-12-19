import { UserProfile } from './types';

const LEGACY_TOKEN_KEY = 'pactvault_token';
const LEGACY_USER_KEY = 'pactvault_user';
const PARTICIPANT_KEY = 'pv_participant_key';

const LEGACY_OWNER_SESSION_COOKIE = 'pv_owner_session';
const LEGACY_OWNER_UID_COOKIE = 'pv_owner_uid';
const CLIENT_ROOMS_COOKIE = 'pv_client_rooms';
const NOTIFY_CONSENT_COOKIE = 'pv_notify_consent';
const NOTIFY_SNOOZE_COOKIE = 'pv_notify_snooze';

export const SESSION_CHANGED_EVENT = 'pv-session-changed';

/**
 * Biến bộ nhớ đóng (Closure Memory) CHỈ lưu hồ sơ user sau khi Backend xác thực HttpOnly Cookie thành công.
 * Tuyệt đối KHÔNG lưu hay đọc JWT/User từ `localStorage`/`sessionStorage`/`document.cookie` để chống hacker chèn JS.
 */
let verifiedMemoryUser: UserProfile | null = null;

function writeCookie(name: string, value: string, maxAgeSec?: number) {
  if (typeof document === 'undefined') return;
  const agePart =
    typeof maxAgeSec === 'number' ? `; Max-Age=${maxAgeSec}` : '';
  document.cookie = `${name}=${encodeURIComponent(
    value,
  )}; Path=/${agePart}; SameSite=Lax`;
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

function purgeLegacyClientAuthStorage() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(LEGACY_TOKEN_KEY);
    localStorage.removeItem(LEGACY_USER_KEY);
    sessionStorage.removeItem(LEGACY_TOKEN_KEY);
    sessionStorage.removeItem(LEGACY_USER_KEY);
  } catch {
    // ignore storage access errors
  }
  writeCookie(LEGACY_OWNER_SESSION_COOKIE, '', 0);
  writeCookie(LEGACY_OWNER_UID_COOKIE, '', 0);
}

function emitSessionChanged() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(SESSION_CHANGED_EVENT));
}

export function setAuthSession(
  _token: string,
  user: UserProfile,
  _rememberMe = true,
) {
  purgeLegacyClientAuthStorage();
  verifiedMemoryUser = user || null;
  emitSessionChanged();
}

export function updateCachedUser(user: UserProfile) {
  purgeLegacyClientAuthStorage();
  verifiedMemoryUser = user || null;
  emitSessionChanged();
}

export function getCachedUser(): UserProfile | null {
  return verifiedMemoryUser;
}

export function clearAuthSession() {
  verifiedMemoryUser = null;
  purgeLegacyClientAuthStorage();
  emitSessionChanged();
}

export async function fetchVerifiedBackendSession(): Promise<UserProfile | null> {
  purgeLegacyClientAuthStorage();
  if (typeof window === 'undefined') return null;
  const apiBase =
    process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
  try {
    const res = await fetch(`${apiBase}/api/auth/session`, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) {
      verifiedMemoryUser = null;
      emitSessionChanged();
      return null;
    }
    const data = await res.json();
    if (data?.authenticated && data?.user?.id) {
      verifiedMemoryUser = data.user as UserProfile;
      emitSessionChanged();
      return verifiedMemoryUser;
    }
  } catch {
    // network error -> fail closed
  }
  verifiedMemoryUser = null;
  emitSessionChanged();
  return null;
}

export async function logoutCurrentSession(): Promise<void> {
  clearAuthSession();
  if (typeof window === 'undefined') return;
  const apiBase =
    process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
  try {
    await fetch(`${apiBase}/api/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // HttpOnly cookie revoke best-effort
  }
  clearAuthSession();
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

export function getActiveCookieSessionSummary(): {
  hasOwnerCookie: boolean;
  ownerUserId: string | null;
  clientRoomCodes: string[];
  hasAnyActiveSession: boolean;
} {
  const ownerUid = verifiedMemoryUser?.id || null;
  const clientRoomCodes = getActiveClientRoomCodes().filter((code) =>
    Boolean(
      typeof window !== 'undefined' &&
        (localStorage.getItem(`pv_room_token_${code}`) ||
          sessionStorage.getItem(`pv_room_token_${code}`)),
    ),
  );

  return {
    hasOwnerCookie: Boolean(ownerUid),
    ownerUserId: ownerUid,
    clientRoomCodes,
    hasAnyActiveSession: Boolean(ownerUid || clientRoomCodes.length > 0),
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
