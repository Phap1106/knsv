const HUMAN_TRUST_STORAGE_KEY = 'pv_human_trust_token_v1';

export function getStoredHumanTrustToken(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(HUMAN_TRUST_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveHumanTrustToken(token?: string | null): void {
  if (typeof window === 'undefined' || !token) return;
  try {
    window.localStorage.setItem(HUMAN_TRUST_STORAGE_KEY, token);
  } catch {
    // ignore storage quota errors
  }
}

export interface HumanGuardSubmission {
  challengeId?: string;
  captchaAnswer?: string;
  humanTrustToken?: string;
  honeypot?: string;
}
