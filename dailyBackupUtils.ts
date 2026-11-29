import {
  BankingApplication,
  KioskTransaction,
  AuditLogItem,
  CashbookEntry
} from '../types/banking';

export interface BackupSettings {
  enabled: boolean;
  reminderHour: number; // 0-23, default 18 (6:00 PM)
  reminderMinute: number; // 0-59, default 0
  lastBackupDate: string | null; // YYYY-MM-DD
  lastBackupAt: string | null; // ISO timestamp
  lastBackupFileName: string | null;
  dismissedDate: string | null; // YYYY-MM-DD if user clicked "Dismiss for today"
  snoozedUntil: number | null; // epoch ms
}

export interface BackupPayload {
  schemaVersion: string;
  systemName: string;
  exportedAt: string;
  backupDate: string;
  exportedBy: string;
  summary: {
    applicationsCount: number;
    kioskTransactionsCount: number;
    auditLogsCount: number;
    cashbookEntriesCount: number;
    byCashDatesCount: number;
  };
  data: {
    applications: BankingApplication[];
    kioskTransactions: KioskTransaction[];
    auditLogs: AuditLogItem[];
    cashbookEntries: CashbookEntry[];
    byCashRegister: Record<string, unknown>;
    cashPlanner?: Record<string, unknown>;
    bachatGat?: Record<string, unknown>;
  };
}

export const STORAGE_KEY_BACKUP_SETTINGS = 'swami_samarth_daily_backup_settings_v1';
const STORAGE_KEY_BY_CASH_V2 = 'swami_samarth_kiosk_by_cash_v2';
const STORAGE_KEY_CASH_PLANNER_V1 = 'swami_samarth_cash_planner_v1';
const STORAGE_KEY_BACHAT_GAT_V1 = 'swami_samarth_bachat_gat_v1';

export const DEFAULT_BACKUP_SETTINGS: BackupSettings = {
  enabled: true,
  reminderHour: 18, // 6:00 PM End of Day
  reminderMinute: 0,
  lastBackupDate: null,
  lastBackupAt: null,
  lastBackupFileName: null,
  dismissedDate: null,
  snoozedUntil: null
};

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatReminderTimeLabel(hour: number, minute: number): string {
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const mm = String(minute).padStart(2, '0');
  return `${String(h12).padStart(2, '0')}:${mm} ${ampm}`;
}

export function loadBackupSettings(): BackupSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_BACKUP_SETTINGS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          ...DEFAULT_BACKUP_SETTINGS,
          ...parsed
        };
      }
    }
  } catch (e) {
    console.error('Failed to load backup settings', e);
  }
  return { ...DEFAULT_BACKUP_SETTINGS };
}

export function saveBackupSettings(settings: BackupSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY_BACKUP_SETTINGS, JSON.stringify(settings));
  } catch (e) {
    console.error('Failed to save backup settings', e);
  }
}

export function shouldTriggerEodBackupPrompt(
  settings: BackupSettings,
  now: Date = new Date()
): boolean {
  if (!settings.enabled) return false;

  const todayKey = getLocalDateKey(now);

  // Already backed up today
  if (settings.lastBackupDate === todayKey) return false;

  // Explicitly dismissed for today
  if (settings.dismissedDate === todayKey) return false;

  // Currently snoozed
  if (settings.snoozedUntil && now.getTime() < settings.snoozedUntil) return false;

  // Check if current local time has reached end-of-day cutoff
  const currentTotalMins = now.getHours() * 60 + now.getMinutes();
  const targetTotalMins = settings.reminderHour * 60 + settings.reminderMinute;

  return currentTotalMins >= targetTotalMins;
}

export function buildFullSystemBackupPayload(params: {
  applications: BankingApplication[];
  kioskTransactions: KioskTransaction[];
  auditLogs: AuditLogItem[];
  cashbookEntries: CashbookEntry[];
  exportedBy: string;
}): BackupPayload {
  const now = new Date();
  const backupDate = getLocalDateKey(now);

  let byCashRegister: Record<string, unknown> = {};
  let cashPlanner: Record<string, unknown> = {};
  let bachatGat: Record<string, unknown> | undefined = undefined;
  try {
    const rawByCash = localStorage.getItem(STORAGE_KEY_BY_CASH_V2);
    if (rawByCash) {
      const parsed = JSON.parse(rawByCash);
      if (parsed && typeof parsed === 'object') {
        byCashRegister = parsed;
      }
    }
    const rawPlanner = localStorage.getItem(STORAGE_KEY_CASH_PLANNER_V1);
    if (rawPlanner) {
      const parsedPlanner = JSON.parse(rawPlanner);
      if (parsedPlanner && typeof parsedPlanner === 'object') {
        cashPlanner = parsedPlanner;
      }
    }
    const rawBg = localStorage.getItem(STORAGE_KEY_BACHAT_GAT_V1);
    if (rawBg) {
      const parsedBg = JSON.parse(rawBg);
      if (parsedBg && typeof parsedBg === 'object') {
        bachatGat = parsedBg;
      }
    }
  } catch {
    byCashRegister = {};
    cashPlanner = {};
    bachatGat = undefined;
  }

  return {
    schemaVersion: '1.0.0',
    systemName: 'Banking Services System',
    exportedAt: now.toISOString(),
    backupDate,
    exportedBy: params.exportedBy,
    summary: {
      applicationsCount: params.applications.length,
      kioskTransactionsCount: params.kioskTransactions.length,
      auditLogsCount: params.auditLogs.length,
      cashbookEntriesCount: params.cashbookEntries.length,
      byCashDatesCount: Object.keys(byCashRegister).length
    },
    data: {
      applications: params.applications,
      kioskTransactions: params.kioskTransactions,
      auditLogs: params.auditLogs,
      cashbookEntries: params.cashbookEntries,
      byCashRegister,
      cashPlanner,
      ...(bachatGat ? { bachatGat } : {})
    }
  };
}

export function downloadSystemJsonBackup(payload: BackupPayload): string {
  const fileName = `banking-services-backup-${payload.backupDate}.json`;
  const jsonString = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Clean up object URL after download initiates
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return fileName;
}
