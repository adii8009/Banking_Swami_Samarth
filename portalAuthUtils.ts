import { evaluateSessionExpiry } from './sessionTimeout';

const PORTAL_CREDS_STORAGE_KEY = 'swami_samarth_portal_auth_creds_v1';
const PORTAL_SESSION_STORAGE_KEY = 'swami_samarth_portal_auth_session_v1';
const PORTAL_REMEMBER_STORAGE_KEY = 'swami_samarth_portal_auth_remember_v1';

export const DEFAULT_PORTAL_LOGIN_ID = 'admin';
export const DEFAULT_PORTAL_PASSWORD = '1234';
export const DEFAULT_RECOVERY_MOBILE = '9028428009';

interface StoredPortalCredentials {
  username: string;
  passwordHash: string;
  recoveryMobile: string;
  updatedAt: string;
}

interface StoredSessionPayload {
  username: string;
  authenticatedAt: string;
  loginAtMs?: number;
  lastActivityAtMs?: number;
}

export interface PortalSessionMeta {
  username: string;
  loginAtMs: number;
  lastActivityAtMs: number;
}

export function normalizeIndianMobile(input: string): string {
  const digits = (input || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

function hashSecret(input: string): string {
  const salted = `ssbp_tuljapur::${input}::v1`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < salted.length; i++) {
    const code = salted.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + (i << 3);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

function readStoredCredentials(): StoredPortalCredentials {
  try {
    const raw = localStorage.getItem(PORTAL_CREDS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredPortalCredentials>;
      if (parsed.username && parsed.passwordHash) {
        const normalizedRecovery = normalizeIndianMobile(parsed.recoveryMobile || '');
        return {
          username: parsed.username,
          passwordHash: parsed.passwordHash,
          recoveryMobile:
            normalizedRecovery.length === 10 ? normalizedRecovery : DEFAULT_RECOVERY_MOBILE,
          updatedAt: parsed.updatedAt || new Date().toISOString()
        };
      }
    }
  } catch (err) {
    console.error('Failed to read portal credentials', err);
  }
  return {
    username: DEFAULT_PORTAL_LOGIN_ID,
    passwordHash: hashSecret(DEFAULT_PORTAL_PASSWORD),
    recoveryMobile: DEFAULT_RECOVERY_MOBILE,
    updatedAt: new Date(0).toISOString()
  };
}

export function getPortalLoginId(): string {
  return readStoredCredentials().username;
}

export function getRecoveryMobile(): string {
  return readStoredCredentials().recoveryMobile || DEFAULT_RECOVERY_MOBILE;
}

export function getMaskedRecoveryMobile(): string {
  const mob = getRecoveryMobile();
  if (mob.length !== 10) return '9028****09';
  return `${mob.slice(0, 4)}****${mob.slice(-2)}`;
}

export function verifyRecoveryMobile(mobileInput: string): boolean {
  const normalizedInput = normalizeIndianMobile(mobileInput);
  if (normalizedInput.length !== 10) return false;
  return normalizedInput === getRecoveryMobile();
}

export function generateMobileResetCode(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return String(100000 + (buf[0] % 900000));
    }
  } catch {
    // fallback below
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function isUsingDefaultCredentials(): boolean {
  const creds = readStoredCredentials();
  return (
    creds.username.toLowerCase() === DEFAULT_PORTAL_LOGIN_ID &&
    creds.passwordHash === hashSecret(DEFAULT_PORTAL_PASSWORD)
  );
}

export function verifyPortalCredentials(usernameInput: string, passwordInput: string): boolean {
  const creds = readStoredCredentials();
  const normalizedInputUser = usernameInput.trim().toLowerCase();
  const normalizedStoredUser = creds.username.trim().toLowerCase();
  if (!normalizedInputUser || !passwordInput) return false;
  return (
    normalizedInputUser === normalizedStoredUser &&
    hashSecret(passwordInput) === creds.passwordHash
  );
}

export function updatePortalCredentials(params: {
  currentPassword: string;
  newUsername: string;
  newPassword: string;
  newRecoveryMobile?: string;
}): { ok: boolean; errorMr?: string; errorEn?: string } {
  const creds = readStoredCredentials();
  if (hashSecret(params.currentPassword) !== creds.passwordHash) {
    return {
      ok: false,
      errorMr: 'सध्याचा पासवर्ड चुकीचा आहे. कृपया बरोबर पासवर्ड टाका.',
      errorEn: 'Current password is incorrect.'
    };
  }

  const trimmedUser = params.newUsername.trim();
  if (trimmedUser.length < 3) {
    return {
      ok: false,
      errorMr: 'लॉगिन आयडी किमान ३ अक्षरांचा असावा.',
      errorEn: 'Login ID must be at least 3 characters.'
    };
  }

  if (params.newPassword.length < 4) {
    return {
      ok: false,
      errorMr: 'नवीन पासवर्ड किमान ४ अक्षरांचा किंवा अंकांचा असावा.',
      errorEn: 'New password must be at least 4 characters.'
    };
  }

  let nextRecovery = creds.recoveryMobile || DEFAULT_RECOVERY_MOBILE;
  if (params.newRecoveryMobile !== undefined && params.newRecoveryMobile.trim() !== '') {
    const normalized = normalizeIndianMobile(params.newRecoveryMobile);
    if (!/^[6-9]\d{9}$/.test(normalized)) {
      return {
        ok: false,
        errorMr: 'कृपया वैध १० अंकी मोबाईल नंबर प्रविष्ट करा.',
        errorEn: 'Please enter a valid 10-digit Indian mobile number.'
      };
    }
    nextRecovery = normalized;
  }

  const nextCreds: StoredPortalCredentials = {
    username: trimmedUser,
    passwordHash: hashSecret(params.newPassword),
    recoveryMobile: nextRecovery,
    updatedAt: new Date().toISOString()
  };

  try {
    localStorage.setItem(PORTAL_CREDS_STORAGE_KEY, JSON.stringify(nextCreds));
    return { ok: true };
  } catch (err) {
    console.error('Failed to save portal credentials', err);
    return {
      ok: false,
      errorMr: 'नवीन लॉगिन माहिती जतन करताना अडचण आली.',
      errorEn: 'Failed to save new credentials.'
    };
  }
}

export function resetPortalPasswordViaMobile(params: {
  mobileInput: string;
  newUsername?: string;
  newPassword: string;
}): { ok: boolean; username?: string; errorMr?: string; errorEn?: string } {
  const creds = readStoredCredentials();
  if (!verifyRecoveryMobile(params.mobileInput)) {
    return {
      ok: false,
      errorMr: 'हा मोबाईल नंबर पासवर्ड रीसेटसाठी नोंदणीकृत नाही. कृपया अधिकृत १० अंकी मोबाईल नंबर टाका.',
      errorEn: 'This mobile number is not registered for password reset.'
    };
  }

  const nextUsername = (params.newUsername ?? creds.username).trim();
  if (nextUsername.length < 3) {
    return {
      ok: false,
      errorMr: 'लॉगिन आयडी किमान ३ अक्षरांचा असावा.',
      errorEn: 'Login ID must be at least 3 characters.'
    };
  }

  if (params.newPassword.length < 4) {
    return {
      ok: false,
      errorMr: 'नवीन पासवर्ड किमान ४ अक्षरांचा किंवा अंकांचा असावा.',
      errorEn: 'New password must be at least 4 characters.'
    };
  }

  const nextCreds: StoredPortalCredentials = {
    username: nextUsername,
    passwordHash: hashSecret(params.newPassword),
    recoveryMobile: creds.recoveryMobile || DEFAULT_RECOVERY_MOBILE,
    updatedAt: new Date().toISOString()
  };

  try {
    localStorage.setItem(PORTAL_CREDS_STORAGE_KEY, JSON.stringify(nextCreds));
    return { ok: true, username: nextUsername };
  } catch (err) {
    console.error('Failed to reset portal password via mobile', err);
    return {
      ok: false,
      errorMr: 'पासवर्ड रीसेट करताना अडचण आली.',
      errorEn: 'Failed to reset password.'
    };
  }
}

function parseActivePortalPayload(raw: string | null): PortalSessionMeta | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredSessionPayload>;
    if (!parsed.username) return null;
    const fallbackMs = parsed.authenticatedAt ? Date.parse(parsed.authenticatedAt) : NaN;
    const loginAtMs =
      typeof parsed.loginAtMs === 'number' && Number.isFinite(parsed.loginAtMs)
        ? parsed.loginAtMs
        : fallbackMs;
    const lastActivityAtMs =
      typeof parsed.lastActivityAtMs === 'number' && Number.isFinite(parsed.lastActivityAtMs)
        ? parsed.lastActivityAtMs
        : loginAtMs;

    if (evaluateSessionExpiry(loginAtMs, lastActivityAtMs) !== null) {
      return null;
    }
    return {
      username: parsed.username,
      loginAtMs,
      lastActivityAtMs
    };
  } catch {
    return null;
  }
}

export function getPortalSessionMeta(): PortalSessionMeta | null {
  try {
    const sessionRaw = sessionStorage.getItem(PORTAL_SESSION_STORAGE_KEY);
    if (sessionRaw) {
      const meta = parseActivePortalPayload(sessionRaw);
      if (meta) return meta;
      clearPortalAuthentication();
      return null;
    }
    const rememberRaw = localStorage.getItem(PORTAL_REMEMBER_STORAGE_KEY);
    if (rememberRaw) {
      const meta = parseActivePortalPayload(rememberRaw);
      if (meta) {
        sessionStorage.setItem(PORTAL_SESSION_STORAGE_KEY, rememberRaw);
        return meta;
      }
      clearPortalAuthentication();
      return null;
    }
  } catch (err) {
    console.error('Failed to read portal session', err);
  }
  return null;
}

export function isPortalAuthenticated(): boolean {
  return getPortalSessionMeta() !== null;
}

export function getAuthenticatedUsername(): string | null {
  return getPortalSessionMeta()?.username || null;
}

export function setPortalAuthenticated(username: string, rememberMe: boolean): PortalSessionMeta {
  const nowMs = Date.now();
  const cleanUser = username.trim() || DEFAULT_PORTAL_LOGIN_ID;
  const payload: StoredSessionPayload = {
    username: cleanUser,
    authenticatedAt: new Date(nowMs).toISOString(),
    loginAtMs: nowMs,
    lastActivityAtMs: nowMs
  };
  const serialized = JSON.stringify(payload);
  try {
    sessionStorage.setItem(PORTAL_SESSION_STORAGE_KEY, serialized);
    if (rememberMe) {
      localStorage.setItem(PORTAL_REMEMBER_STORAGE_KEY, serialized);
    } else {
      localStorage.removeItem(PORTAL_REMEMBER_STORAGE_KEY);
    }
  } catch (err) {
    console.error('Failed to persist portal session', err);
  }
  return {
    username: cleanUser,
    loginAtMs: nowMs,
    lastActivityAtMs: nowMs
  };
}

export function touchPortalSessionActivity(nowMs: number = Date.now()): void {
  try {
    const sessionRaw = sessionStorage.getItem(PORTAL_SESSION_STORAGE_KEY);
    if (sessionRaw) {
      const parsed = JSON.parse(sessionRaw) as StoredSessionPayload;
      if (parsed && parsed.username) {
        const updated = JSON.stringify({ ...parsed, lastActivityAtMs: nowMs });
        sessionStorage.setItem(PORTAL_SESSION_STORAGE_KEY, updated);
        if (localStorage.getItem(PORTAL_REMEMBER_STORAGE_KEY)) {
          localStorage.setItem(PORTAL_REMEMBER_STORAGE_KEY, updated);
        }
      }
    }
  } catch {
    // non-fatal
  }
}

export function clearPortalAuthentication(): void {
  try {
    sessionStorage.removeItem(PORTAL_SESSION_STORAGE_KEY);
    localStorage.removeItem(PORTAL_REMEMBER_STORAGE_KEY);
  } catch (err) {
    console.error('Failed to clear portal session', err);
  }
}
