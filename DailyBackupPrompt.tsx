import React from 'react';
import {
  Download,
  HardDriveDownload,
  Clock,
  X,
  CheckCircle2,
  AlertCircle,
  FileJson,
  ShieldCheck,
  Bell,
  SlidersHorizontal
} from 'lucide-react';
import {
  BackupSettings,
  formatReminderTimeLabel,
  getLocalDateKey
} from '../utils/dailyBackupUtils';

interface DailyBackupPromptProps {
  visible: boolean;
  applicationsCount: number;
  transactionsCount: number;
  auditLogsCount: number;
  cashbookCount: number;
  reminderHour: number;
  reminderMinute: number;
  onDownloadBackup: () => void;
  onSnooze: () => void;
  onDismissToday: () => void;
  lang?: 'mr' | 'en';
}

export const DailyBackupPrompt: React.FC<DailyBackupPromptProps> = ({
  visible,
  applicationsCount,
  transactionsCount,
  auditLogsCount,
  cashbookCount,
  reminderHour,
  reminderMinute,
  onDownloadBackup,
  onSnooze,
  onDismissToday,
  lang = 'mr'
}) => {
  if (!visible) return null;
  const isMr = lang === 'mr';
  const todayStr = getLocalDateKey();

  return (
    <div
      role="dialog"
      aria-label={isMr ? 'दैनिक JSON बॅकअप सूचना' : 'Daily JSON Backup Reminder'}
      className="no-print fixed bottom-5 right-5 z-50 w-[calc(100vw-2.5rem)] max-w-md bg-white rounded-2xl border-2 border-amber-500 shadow-2xl overflow-hidden animate-in slide-in-from-bottom-5 fade-in"
    >
      {/* Top Alert Header */}
      <div className="bg-gradient-to-r from-[#002a54] via-[#003d7a] to-slate-900 text-white px-4 py-3 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-amber-400 text-slate-950 shadow-sm shrink-0">
            <HardDriveDownload className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-black tracking-wide text-white">
                {isMr ? 'दैनिक बॅकअप सूचना (End of Day)' : 'End-of-Day Daily Backup'}
              </h3>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-amber-400 text-slate-950">
                {todayStr}
              </span>
            </div>
            <p className="text-[11px] text-sky-200 mt-0.5">
              {isMr
                ? `दैनिक वेळ (${formatReminderTimeLabel(reminderHour, reminderMinute)}) पूर्ण • सुरक्षिततेसाठी आजचा JSON बॅकअप डाउनलोड करा`
                : `Scheduled EOD (${formatReminderTimeLabel(reminderHour, reminderMinute)}) reached • Save your daily JSON backup`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismissToday}
          className="p-1 rounded-lg text-sky-200 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
          title={isMr ? 'आजसाठी बंद करा' : 'Dismiss for today'}
          aria-label="Dismiss backup prompt"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body Summary */}
      <div className="p-4 space-y-3 bg-amber-50/40">
        <p className="text-xs text-slate-700 leading-relaxed font-medium">
          {isMr
            ? 'बँकिंग सेवा प्रणालीतील सर्व अर्ज, बँक व्यवहार नोंदी (KO Register), रोख रक्कम व ऑडिट लॉग स्थानिक संगणकावर JSON फाईलमध्ये जतन करा:'
            : 'Download a local JSON backup containing all Banking Services System applications, kiosk transaction logs, cash register, and audit trail:'}
        </p>

        {/* Data Counts Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="bg-white border border-slate-200 rounded-xl px-2.5 py-2 text-center">
            <div className="text-[10px] font-semibold text-slate-500">
              {isMr ? 'अर्ज' : 'Apps'}
            </div>
            <div className="text-sm font-mono font-black text-blue-900">
              {applicationsCount}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl px-2.5 py-2 text-center">
            <div className="text-[10px] font-semibold text-slate-500">
              {isMr ? 'बँक व्यवहार' : 'Txns'}
            </div>
            <div className="text-sm font-mono font-black text-emerald-800">
              {transactionsCount}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl px-2.5 py-2 text-center">
            <div className="text-[10px] font-semibold text-slate-500">
              {isMr ? 'ऑडिट लॉग' : 'Audits'}
            </div>
            <div className="text-sm font-mono font-black text-purple-900">
              {auditLogsCount}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl px-2.5 py-2 text-center">
            <div className="text-[10px] font-semibold text-slate-500">
              {isMr ? 'हिशोब' : 'Cashbook'}
            </div>
            <div className="text-sm font-mono font-black text-amber-800">
              {cashbookCount}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onDownloadBackup}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white font-black text-xs rounded-xl shadow-md transition cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{isMr ? 'JSON बॅकअप डाउनलोड करा' : 'Download JSON Backup'}</span>
          </button>

          <button
            type="button"
            onClick={onSnooze}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl border border-slate-300 transition cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            <span>{isMr ? '३० मिनिटांनी' : 'Snooze 30m'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface DailyBackupManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: BackupSettings;
  onUpdateSettings: (patch: Partial<BackupSettings>) => void;
  onDownloadBackupNow: () => void;
  onTriggerTestPrompt: () => void;
  applicationsCount: number;
  transactionsCount: number;
  auditLogsCount: number;
  cashbookCount: number;
  lang?: 'mr' | 'en';
}

export const DailyBackupManagerModal: React.FC<DailyBackupManagerModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  onDownloadBackupNow,
  onTriggerTestPrompt,
  applicationsCount,
  transactionsCount,
  auditLogsCount,
  cashbookCount,
  lang = 'mr'
}) => {
  if (!isOpen) return null;
  const isMr = lang === 'mr';
  const todayStr = getLocalDateKey();
  const isBackedUpToday = settings.lastBackupDate === todayStr;

  const reminderTimeOptions = [
    { hour: 17, minute: 0, label: '05:00 PM (17:00)' },
    { hour: 18, minute: 0, label: '06:00 PM (18:00)' },
    { hour: 19, minute: 0, label: '07:00 PM (19:00)' },
    { hour: 20, minute: 0, label: '08:00 PM (20:00)' },
    { hour: 21, minute: 0, label: '09:00 PM (21:00)' }
  ];

  const currentTimeValue = `${settings.reminderHour}:${settings.reminderMinute}`;

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
        {/* Header */}
        <div className="bg-[#002a54] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-400 text-slate-950 rounded-xl">
              <FileJson className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black">
                {isMr ? 'दैनिक JSON बॅकअप व डेटा संरक्षण' : 'Daily JSON Backup Manager'}
              </h2>
              <p className="text-[11px] text-sky-200">
                {isMr
                  ? 'बँकिंग सेवा प्रणाली • स्वयंचलित दिवसाअखेर बॅकअप सूचना'
                  : 'Banking Services System • Automated End-of-Day Backup'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-sky-200 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Today's Status Banner */}
          <div
            className={`rounded-xl p-3.5 border flex items-start gap-3 ${
              isBackedUpToday
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}
          >
            {isBackedUpToday ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            )}
            <div className="text-xs space-y-1 flex-1">
              <div className="font-black">
                {isBackedUpToday
                  ? isMr
                    ? `आजचा (${todayStr}) बॅकअप पूर्ण झाला आहे ✓`
                    : `Today's backup (${todayStr}) is completed ✓`
                  : isMr
                    ? `आजचा (${todayStr}) दैनिक बॅकअप अद्याप प्रलंबित आहे`
                    : `Today's backup (${todayStr}) has not been downloaded yet`}
              </div>
              {settings.lastBackupAt ? (
                <div className="text-[11px] opacity-85 font-mono">
                  {isMr ? 'शेवटचा बॅकअप: ' : 'Last Backup: '}
                  {new Date(settings.lastBackupAt).toLocaleString(isMr ? 'mr-IN' : 'en-IN')}
                  {settings.lastBackupFileName ? ` (${settings.lastBackupFileName})` : ''}
                </div>
              ) : (
                <div className="text-[11px] opacity-80">
                  {isMr
                    ? 'अद्याप एकही स्थानिक JSON बॅकअप घेतलेला नाही.'
                    : 'No local JSON backup downloaded yet.'}
                </div>
              )}
            </div>
          </div>

          {/* Data Snapshot Summary */}
          <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 space-y-2">
            <div className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-700" />
              <span>{isMr ? 'बॅकअपमध्ये समाविष्ट असलेला एकूण डेटा:' : 'Records included in JSON export:'}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div className="bg-white rounded-lg p-2 border border-slate-200">
                <div className="text-[10px] text-slate-500 font-semibold">{isMr ? 'अर्ज' : 'Applications'}</div>
                <div className="font-mono font-black text-sm text-slate-900">{applicationsCount}</div>
              </div>
              <div className="bg-white rounded-lg p-2 border border-slate-200">
                <div className="text-[10px] text-slate-500 font-semibold">{isMr ? 'व्यवहार लॉग' : 'Transactions'}</div>
                <div className="font-mono font-black text-sm text-slate-900">{transactionsCount}</div>
              </div>
              <div className="bg-white rounded-lg p-2 border border-slate-200">
                <div className="text-[10px] text-slate-500 font-semibold">{isMr ? 'ऑडिट लॉग' : 'Audit Logs'}</div>
                <div className="font-mono font-black text-sm text-slate-900">{auditLogsCount}</div>
              </div>
              <div className="bg-white rounded-lg p-2 border border-slate-200">
                <div className="text-[10px] text-slate-500 font-semibold">{isMr ? 'हिशोब नोंदी' : 'Cashbook'}</div>
                <div className="font-mono font-black text-sm text-slate-900">{cashbookCount}</div>
              </div>
            </div>
          </div>

          {/* Automation Settings */}
          <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-blue-700" />
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    {isMr ? 'स्वयंचलित दैनिक बॅकअप सूचना' : 'Automated End-of-Day Prompt'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {isMr
                      ? 'निश्चित वेळेनंतर बॅकअप नसल्यास स्क्रीनवर सूचना दाखवा'
                      : 'Prompt to download JSON when end-of-day cutoff arrives'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onUpdateSettings({ enabled: !settings.enabled })}
                className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                  settings.enabled
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {settings.enabled ? (isMr ? 'सक्रिय (ON)' : 'Enabled') : (isMr ? 'बंद (OFF)' : 'Disabled')}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
                <span>{isMr ? 'दिवसाअखेर सूचना वेळ:' : 'End-of-Day Reminder Time:'}</span>
              </label>
              <select
                value={currentTimeValue}
                onChange={(e) => {
                  const [h, m] = e.target.value.split(':').map(Number);
                  onUpdateSettings({
                    reminderHour: h,
                    reminderMinute: m,
                    dismissedDate: null,
                    snoozedUntil: null
                  });
                }}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-blue-600"
              >
                {reminderTimeOptions.map(opt => (
                  <option key={opt.label} value={`${opt.hour}:${opt.minute}`}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Primary & Secondary Action Buttons */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onDownloadBackupNow();
                onClose();
              }}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white font-black text-xs rounded-xl shadow-sm transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{isMr ? 'आत्ताच JSON बॅकअप डाउनलोड करा' : 'Download JSON Backup Now'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onTriggerTestPrompt();
              }}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-xs rounded-xl border border-amber-300 transition cursor-pointer"
              title={isMr ? 'दिवसाअखेर बॅकअप सूचना कशी दिसते ते तपासा' : 'Preview the End-of-Day notification prompt'}
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{isMr ? 'सूचना चाचणी' : 'Test Prompt'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
