import { UserProfile } from './types';

const TOKEN_KEY = 'pactvault_token';
const USER_KEY = 'pactvault_user';
const PARTICIPANT_KEY = 'pv_participant_key';

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthSession(token: string, user: UserProfile) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function updateCachedUser(user: UserProfile) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(USER_KEY, JSON.stringify(user));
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

export function getRoomGuestToken(roomCode: string): string | null {
  if (typeof window === 'undefined') return null;
  return sessionStorage.getItem(`pv_room_token_${roomCode}`);
}

export function setRoomGuestToken(roomCode: string, token: string) {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem(`pv_room_token_${roomCode}`, token);
}

export function clearRoomGuestToken(roomCode: string) {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem(`pv_room_token_${roomCode}`);
}

export function getSavedGuestName(roomCode: string): string {
  if (typeof window === 'undefined') return '';
  return sessionStorage.getItem(`pv_guest_name_${roomCode}`) || '';
}

export function setSavedGuestName(roomCode: string, name: string) {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem(`pv_guest_name_${roomCode}`, name);
}
