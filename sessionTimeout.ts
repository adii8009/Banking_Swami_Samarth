export const MAX_ACTIVE_SESSION_MS = 30 * 60 * 1000; // 30 minutes max active login duration
export const IDLE_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes inactivity auto-logout

export type AutoLogoutReason = 'idle_timeout' | 'max_session';

export function evaluateSessionExpiry(
  loginAtMs: number,
  lastActivityAtMs: number,
  nowMs: number = Date.now(),
  maxSessionMs: number = MAX_ACTIVE_SESSION_MS,
  idleTimeoutMs: number = IDLE_TIMEOUT_MS
): AutoLogoutReason | null {
  if (!Number.isFinite(loginAtMs) || loginAtMs <= 0) {
    return 'max_session';
  }
  if (!Number.isFinite(lastActivityAtMs) || lastActivityAtMs <= 0) {
    return 'idle_timeout';
  }
  if (nowMs - loginAtMs >= maxSessionMs) {
    return 'max_session';
  }
  if (nowMs - lastActivityAtMs >= idleTimeoutMs) {
    return 'idle_timeout';
  }
  return null;
}

export function getAutoLogoutMessage(
  reason: AutoLogoutReason | null | undefined,
  lang: 'mr' | 'en' = 'mr'
): string | null {
  if (!reason) return null;
  if (reason === 'idle_timeout') {
    return lang === 'mr'
      ? 'तुम्ही ५ मिनिटे कोणतेही काम न केल्यामुळे सुरक्षिततेसाठी ऑटोमॅटिक लॉग आउट केले आहे. कृपया पुन्हा लॉगिन करा.'
      : 'You were automatically logged out after 5 minutes of inactivity. Please sign in again.';
  }
  return lang === 'mr'
    ? 'तुमची ३० मिनिटांची लॉगिन मुदत पूर्ण झाल्यामुळे सुरक्षिततेसाठी ऑटोमॅटिक लॉग आउट केले आहे. कृपया पुन्हा लॉगिन करा.'
    : 'Your 30-minute active session limit has ended for security. Please sign in again.';
}
