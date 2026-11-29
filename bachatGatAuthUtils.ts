import { evaluateSessionExpiry } from './sessionTimeout';

const BG_CREDS_STORAGE_KEY = 'swami_samarth_bg_auth_creds_v1';
const BG_SESSION_STORAGE_KEY = 'swami_samarth_bg_auth_session_v1';
const BG_ISSUES_STORAGE_KEY = 'swami_samarth_bg_member_issues_v1';
const BG_LOAN_REQUESTS_STORAGE_KEY = 'swami_samarth_bg_loan_requests_v1';

export type BachatGatRole = 'director' | 'member';

export const DEFAULT_BG_DIRECTOR_ID = 'sanchalak';
export const DEFAULT_BG_DIRECTOR_PASS = '1111';
export const DEFAULT_BG_MEMBER_ID = 'sabhasad';
export const DEFAULT_BG_MEMBER_PASS = '2222';

interface RoleCredentialRecord {
  username: string;
  passwordHash: string;
  updatedAt: string;
}

interface StoredBachatGatCredentials {
  director: RoleCredentialRecord;
  member: RoleCredentialRecord;
}

export interface StoredBachatGatSession {
  role: BachatGatRole;
  username: string;
  loggedInAt: string;
  loginAtMs: number;
  lastActivityAtMs: number;
}

export type BachatGatIssueStatus = 'pending' | 'resolved' | 'approved' | 'rejected';
export type BachatGatSubmissionType = 'issue' | 'installment_claim';
export type BachatGatClaimKind = 'share_deposit' | 'loan_repayment' | 'lump_sum';

export interface BachatGatInstallmentClaim {
  kind: BachatGatClaimKind;
  amount: number;
  monthKey: string;
  paymentDate: string;
  paymentMode: 'cash' | 'bank';
  referenceNo?: string;
}

export interface BachatGatMemberIssue {
  id: string;
  submissionType?: BachatGatSubmissionType; // default 'issue'
  memberId?: string;
  memberLabel: string;
  category: string;
  message: string;
  installmentClaim?: BachatGatInstallmentClaim;
  createdAt: string;
  status: BachatGatIssueStatus;
  directorNote?: string;
  approvedTxnNote?: string;
  resolvedAt?: string;
}

function hashBgSecret(role: BachatGatRole, input: string): string {
  const salted = `ssbg_tuljapur::${role}::${input}::v1`;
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

function readBgCredentials(): StoredBachatGatCredentials {
  const defaults: StoredBachatGatCredentials = {
    director: {
      username: DEFAULT_BG_DIRECTOR_ID,
      passwordHash: hashBgSecret('director', DEFAULT_BG_DIRECTOR_PASS),
      updatedAt: new Date(0).toISOString()
    },
    member: {
      username: DEFAULT_BG_MEMBER_ID,
      passwordHash: hashBgSecret('member', DEFAULT_BG_MEMBER_PASS),
      updatedAt: new Date(0).toISOString()
    }
  };
  try {
    const raw = localStorage.getItem(BG_CREDS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredBachatGatCredentials>;
      return {
        director:
          parsed.director?.username && parsed.director?.passwordHash
            ? parsed.director
            : defaults.director,
        member:
          parsed.member?.username && parsed.member?.passwordHash
            ? parsed.member
            : defaults.member
      };
    }
  } catch (err) {
    console.error('Failed to read Bachat Gat credentials', err);
  }
  return defaults;
}

export function getBgRoleLoginId(role: BachatGatRole): string {
  return readBgCredentials()[role].username;
}

export function isBgRoleUsingDefault(role: BachatGatRole): boolean {
  const creds = readBgCredentials()[role];
  const defId = role === 'director' ? DEFAULT_BG_DIRECTOR_ID : DEFAULT_BG_MEMBER_ID;
  const defPass = role === 'director' ? DEFAULT_BG_DIRECTOR_PASS : DEFAULT_BG_MEMBER_PASS;
  return (
    creds.username.trim().toLowerCase() === defId &&
    creds.passwordHash === hashBgSecret(role, defPass)
  );
}

export function verifyBachatGatCredentials(
  role: BachatGatRole,
  usernameInput: string,
  passwordInput: string
): boolean {
  const record = readBgCredentials()[role];
  const uIn = usernameInput.trim().toLowerCase();
  const uStored = record.username.trim().toLowerCase();
  if (!uIn || !passwordInput) return false;
  return uIn === uStored && hashBgSecret(role, passwordInput) === record.passwordHash;
}

export function updateBachatGatRoleCredentials(params: {
  targetRole: BachatGatRole;
  newUsername: string;
  newPassword: string;
}): { ok: boolean; errorMr?: string; errorEn?: string } {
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
      errorMr: 'पासवर्ड किमान ४ अक्षरांचा किंवा अंकांचा असावा.',
      errorEn: 'Password must be at least 4 characters.'
    };
  }

  const current = readBgCredentials();
  const otherRole: BachatGatRole = params.targetRole === 'director' ? 'member' : 'director';
  if (trimmedUser.toLowerCase() === current[otherRole].username.trim().toLowerCase()) {
    return {
      ok: false,
      errorMr: 'संचालक व सभासद लॉगिन आयडी वेगवेगळे असणे आवश्यक आहे.',
      errorEn: 'Director and Member Login IDs must be different.'
    };
  }

  const updated: StoredBachatGatCredentials = {
    ...current,
    [params.targetRole]: {
      username: trimmedUser,
      passwordHash: hashBgSecret(params.targetRole, params.newPassword),
      updatedAt: new Date().toISOString()
    }
  };

  try {
    localStorage.setItem(BG_CREDS_STORAGE_KEY, JSON.stringify(updated));
    return { ok: true };
  } catch (err) {
    console.error('Failed to save Bachat Gat role credentials', err);
    return {
      ok: false,
      errorMr: 'लॉगिन माहिती जतन करताना अडचण आली.',
      errorEn: 'Failed to save credentials.'
    };
  }
}

export function getBachatGatSession(): StoredBachatGatSession | null {
  try {
    const raw = sessionStorage.getItem(BG_SESSION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredBachatGatSession>;
      if ((parsed.role === 'director' || parsed.role === 'member') && parsed.username) {
        const fallbackMs = parsed.loggedInAt ? Date.parse(parsed.loggedInAt) : NaN;
        const loginAtMs =
          typeof parsed.loginAtMs === 'number' && Number.isFinite(parsed.loginAtMs)
            ? parsed.loginAtMs
            : fallbackMs;
        const lastActivityAtMs =
          typeof parsed.lastActivityAtMs === 'number' && Number.isFinite(parsed.lastActivityAtMs)
            ? parsed.lastActivityAtMs
            : loginAtMs;

        if (evaluateSessionExpiry(loginAtMs, lastActivityAtMs) !== null) {
          clearBachatGatSession();
          return null;
        }
        return {
          role: parsed.role,
          username: parsed.username,
          loggedInAt: parsed.loggedInAt || new Date(loginAtMs).toISOString(),
          loginAtMs,
          lastActivityAtMs
        };
      }
    }
  } catch (err) {
    console.error('Failed to read Bachat Gat session', err);
  }
  return null;
}

export function setBachatGatSession(
  role: BachatGatRole,
  username: string,
  preserveLoginAtMs?: number
): StoredBachatGatSession {
  const nowMs = Date.now();
  const loginAtMs =
    preserveLoginAtMs && Number.isFinite(preserveLoginAtMs) ? preserveLoginAtMs : nowMs;
  const payload: StoredBachatGatSession = {
    role,
    username: username.trim(),
    loggedInAt: new Date(loginAtMs).toISOString(),
    loginAtMs,
    lastActivityAtMs: nowMs
  };
  try {
    sessionStorage.setItem(BG_SESSION_STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    console.error('Failed to persist Bachat Gat session', err);
  }
  return payload;
}

export function touchBachatGatSessionActivity(nowMs: number = Date.now()): void {
  try {
    const raw = sessionStorage.getItem(BG_SESSION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredBachatGatSession;
      if (parsed && parsed.username) {
        sessionStorage.setItem(
          BG_SESSION_STORAGE_KEY,
          JSON.stringify({ ...parsed, lastActivityAtMs: nowMs })
        );
      }
    }
  } catch {
    // non-fatal
  }
}

export function clearBachatGatSession(): void {
  try {
    sessionStorage.removeItem(BG_SESSION_STORAGE_KEY);
  } catch (err) {
    console.error('Failed to clear Bachat Gat session', err);
  }
}

// ==================== MEMBER ISSUES & SUGGESTIONS (ONLY DIRECTOR CAN VIEW) ====================

export function loadBachatGatIssues(): BachatGatMemberIssue[] {
  try {
    const raw = localStorage.getItem(BG_ISSUES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.error('Failed to load Bachat Gat issues', err);
  }
  return [];
}

function saveBachatGatIssues(issues: BachatGatMemberIssue[]): void {
  try {
    localStorage.setItem(BG_ISSUES_STORAGE_KEY, JSON.stringify(issues));
  } catch (err) {
    console.error('Failed to save Bachat Gat issues', err);
  }
}

export function submitBachatGatIssue(params: {
  submissionType?: BachatGatSubmissionType;
  memberId?: string;
  memberLabel: string;
  category: string;
  message: string;
  installmentClaim?: BachatGatInstallmentClaim;
}): BachatGatMemberIssue {
  const existing = loadBachatGatIssues();
  const submissionType: BachatGatSubmissionType = params.submissionType || 'issue';
  const nextIssue: BachatGatMemberIssue = {
    id: `BGI-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
    submissionType,
    memberId: params.memberId,
    memberLabel: params.memberLabel.trim() || 'सभासद (निनावी)',
    category:
      params.category.trim() ||
      (submissionType === 'installment_claim' ? 'भरलेला हप्ता नोंद' : 'इतर अडचण / सूचना'),
    message: params.message.trim(),
    installmentClaim: params.installmentClaim,
    createdAt: new Date().toISOString(),
    status: 'pending'
  };
  saveBachatGatIssues([nextIssue, ...existing]);
  return nextIssue;
}

export function updateBachatGatIssue(
  issueId: string,
  patch: {
    status: BachatGatIssueStatus;
    directorNote?: string;
    approvedTxnNote?: string;
  }
): BachatGatMemberIssue[] {
  const existing = loadBachatGatIssues();
  const isDone =
    patch.status === 'resolved' ||
    patch.status === 'approved' ||
    patch.status === 'rejected';
  const updated = existing.map(item =>
    item.id === issueId
      ? {
          ...item,
          status: patch.status,
          directorNote: patch.directorNote !== undefined ? patch.directorNote : item.directorNote,
          approvedTxnNote:
            patch.approvedTxnNote !== undefined ? patch.approvedTxnNote : item.approvedTxnNote,
          resolvedAt: isDone ? new Date().toISOString() : undefined
        }
      : item
  );
  saveBachatGatIssues(updated);
  return updated;
}

export function deleteBachatGatIssue(issueId: string): BachatGatMemberIssue[] {
  const updated = loadBachatGatIssues().filter(item => item.id !== issueId);
  saveBachatGatIssues(updated);
  return updated;
}

// ==================== SHARED LOAN DEMAND / REQUESTS (VISIBLE TO ALL) ====================

export type BachatGatLoanRequestStatus = 'pending' | 'approved' | 'rejected';

export interface BachatGatLoanRequest {
  id: string;
  memberId: string;
  memberLabel: string;
  requestedAmount: number;
  monthKey: string; // YYYY-MM
  requestedDate: string; // YYYY-MM-DD
  purpose: string;
  submittedByRole: BachatGatRole;
  status: BachatGatLoanRequestStatus;
  directorNote?: string;
  createdAt: string;
  updatedAt?: string;
}

export function loadBachatGatLoanRequests(): BachatGatLoanRequest[] {
  try {
    const raw = localStorage.getItem(BG_LOAN_REQUESTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.error('Failed to load Bachat Gat loan requests', err);
  }
  return [];
}

function saveBachatGatLoanRequests(requests: BachatGatLoanRequest[]): void {
  try {
    localStorage.setItem(BG_LOAN_REQUESTS_STORAGE_KEY, JSON.stringify(requests));
  } catch (err) {
    console.error('Failed to save Bachat Gat loan requests', err);
  }
}

export function submitBachatGatLoanRequest(params: {
  memberId: string;
  memberLabel: string;
  requestedAmount: number;
  monthKey: string;
  requestedDate: string;
  purpose: string;
  submittedByRole: BachatGatRole;
}): BachatGatLoanRequest {
  const existing = loadBachatGatLoanRequests();
  const nextReq: BachatGatLoanRequest = {
    id: `BGLR-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
    memberId: params.memberId,
    memberLabel: params.memberLabel.trim(),
    requestedAmount: Math.max(0, Math.round((Number(params.requestedAmount) || 0) * 100) / 100),
    monthKey: params.monthKey,
    requestedDate: params.requestedDate,
    purpose: params.purpose.trim() || 'वैयक्तिक / व्यवसाय गरज',
    submittedByRole: params.submittedByRole,
    status: 'pending',
    createdAt: new Date().toISOString()
  };
  saveBachatGatLoanRequests([nextReq, ...existing]);
  return nextReq;
}

export function updateBachatGatLoanRequestStatus(
  requestId: string,
  status: BachatGatLoanRequestStatus,
  directorNote?: string
): BachatGatLoanRequest[] {
  const existing = loadBachatGatLoanRequests();
  const nowIso = new Date().toISOString();
  const updated = existing.map(item =>
    item.id === requestId
      ? {
          ...item,
          status,
          directorNote: directorNote !== undefined ? directorNote : item.directorNote,
          updatedAt: nowIso
        }
      : item
  );
  saveBachatGatLoanRequests(updated);
  return updated;
}

export function deleteBachatGatLoanRequest(requestId: string): BachatGatLoanRequest[] {
  const updated = loadBachatGatLoanRequests().filter(item => item.id !== requestId);
  saveBachatGatLoanRequests(updated);
  return updated;
}

