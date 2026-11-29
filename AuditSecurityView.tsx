import React, { useState } from 'react';
import { AuditLogItem } from '../types/banking';
import { 
  ShieldCheck, Lock, AlertTriangle, Key, UserCheck, 
  EyeOff, CheckCircle2, FileText, Database, ShieldAlert,
  HardDriveDownload, Download, Bell, Clock, KeyRound
} from 'lucide-react';
import {
  BackupSettings,
  formatReminderTimeLabel,
  getLocalDateKey
} from '../utils/dailyBackupUtils';
import {
  getPortalLoginId,
  getRecoveryMobile,
  updatePortalCredentials
} from '../utils/portalAuthUtils';

interface AuditSecurityViewProps {
  auditLogs: AuditLogItem[];
  currentRole: string;
  onChangeRole: (role: string) => void;
  lang?: 'mr' | 'en';
  backupSettings?: BackupSettings;
  onUpdateBackupSettings?: (patch: Partial<BackupSettings>) => void;
  onDownloadBackupNow?: () => void;
  onTriggerTestBackupPrompt?: () => void;
  onCredentialsUpdated?: (newUsername: string) => void;
}

export const AuditSecurityView: React.FC<AuditSecurityViewProps> = ({
  auditLogs,
  currentRole,
  onChangeRole,
  lang = 'mr',
  backupSettings,
  onUpdateBackupSettings,
  onDownloadBackupNow,
  onTriggerTestBackupPrompt,
  onCredentialsUpdated
}) => {
  const isMr = lang === 'mr';
  const todayStr = getLocalDateKey();
  const isBackedUpToday = backupSettings?.lastBackupDate === todayStr;

  const [currPwd, setCurrPwd] = useState('');
  const [newUserId, setNewUserId] = useState(() => getPortalLoginId());
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [recoveryMobileInput, setRecoveryMobileInput] = useState(() => getRecoveryMobile());
  const [credFeedback, setCredFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const handleSavePortalCreds = (e: React.FormEvent) => {
    e.preventDefault();
    setCredFeedback(null);
    if (newPwd !== confirmPwd) {
      setCredFeedback({
        type: 'error',
        text: isMr ? 'नवीन पासवर्ड व खात्री पासवर्ड जुळत नाहीत.' : 'New password and confirm password do not match.'
      });
      return;
    }
    const res = updatePortalCredentials({
      currentPassword: currPwd,
      newUsername: newUserId,
      newPassword: newPwd,
      newRecoveryMobile: recoveryMobileInput
    });
    if (!res.ok) {
      setCredFeedback({
        type: 'error',
        text: isMr ? res.errorMr || 'त्रुटी आली.' : res.errorEn || 'Error updating credentials.'
      });
      return;
    }
    const updatedUser = newUserId.trim();
    setCurrPwd('');
    setNewPwd('');
    setConfirmPwd('');
    setRecoveryMobileInput(getRecoveryMobile());
    setCredFeedback({
      type: 'success',
      text: isMr
        ? `बँकिंग सेवा लॉगिन आयडी (${updatedUser}), पासवर्ड व रीसेट मोबाईल (${getRecoveryMobile()}) यशस्वीरीत्या अपडेट झाला!`
        : `Banking Seva Login ID (${updatedUser}), password & recovery mobile updated!`
    });
    onCredentialsUpdated?.(updatedUser);
  };

  return (
    <div className="space-y-6">
      
      {/* Security Compliance Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
          <div className="p-3 bg-emerald-50 text-emerald-700 rounded-xl">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              {isMr ? 'बँकिंग सुरक्षा, गोपनीयता व नियामक मानके' : 'Banking Security & Compliance Standards'}
            </h2>
            <p className="text-xs text-slate-500">
              {isMr ? 'रिझर्व्ह बँक ऑफ इंडिया (RBI) व SBI सुरक्षा मार्गदर्शक तत्त्वांचे काटेकोर पालन' : 'Adherence to RBI & SBI cyber security guidelines'}
            </p>
          </div>
        </div>

        {/* 6 Security Pillars Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          
          <div className="bg-rose-50/60 border border-rose-200 rounded-xl p-3.5 space-y-1">
            <div className="flex items-center gap-2 text-rose-800 font-bold text-xs">
              <Lock className="w-4 h-4 text-rose-600" />
              <span>{isMr ? '१. पासवर्ड / पिन संरक्षण' : '1. PIN & Password Protection'}</span>
            </div>
            <p className="text-[11px] text-slate-600">
              {isMr 
                ? 'OTP, ATM PIN, CVV व नेटबँकिंग पासवर्ड कधीही विचारले किंवा साठवले जात नाहीत. प्रणाली केवळ कायदेशीर अर्ज व्यवस्थापनासाठी आहे.'
                : 'Zero storage policy for PIN, CVV, OTP and passwords. Purely administrative application management.'}
            </p>
          </div>

          <div className="bg-blue-50/60 border border-blue-200 rounded-xl p-3.5 space-y-1">
            <div className="flex items-center gap-2 text-blue-900 font-bold text-xs">
              <EyeOff className="w-4 h-4 text-blue-700" />
              <span>{isMr ? '२. खाते क्रमांक डेटा मास्किंग' : '2. Account Number Masking'}</span>
            </div>
            <p className="text-[11px] text-slate-600">
              {isMr 
                ? 'अनधिकृत व्यक्तींना ग्राहकांची आर्थिक माहिती दिसू नये म्हणून खाते क्रमांक बाय-डिफॉल्ट मास्क्ड (उदा. 3210****8712) स्वरूपात ठेवला जातो.'
                : 'Sensitive account digits masked by default to prevent visual shoulder surfing.'}
            </p>
          </div>

          <div className="bg-purple-50/60 border border-purple-200 rounded-xl p-3.5 space-y-1">
            <div className="flex items-center gap-2 text-purple-900 font-bold text-xs">
              <UserCheck className="w-4 h-4 text-purple-700" />
              <span>{isMr ? '३. अधिकारानुसार प्रवेश (RBAC)' : '3. Role-Based Access Control'}</span>
            </div>
            <p className="text-[11px] text-slate-600">
              {isMr 
                ? 'ऑपरेटर, शाखा व्यवस्थापक व ग्राहक सहाय्यक यांच्यासाठी कार्यक्षेत्राप्रमाणेच अधिकार मर्यादा निश्चित केली आहे.'
                : 'Strict operational boundaries between Operator, Branch Manager, and Counter Assistant.'}
            </p>
          </div>

          <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-3.5 space-y-1">
            <div className="flex items-center gap-2 text-amber-900 font-bold text-xs">
              <Database className="w-4 h-4 text-amber-700" />
              <span>{isMr ? '४. संपूर्ण ऑडिट लॉग नोंदणी' : '4. Tamper-Evident Audit Trail'}</span>
            </div>
            <p className="text-[11px] text-slate-600">
              {isMr 
                ? 'प्रत्येक अर्ज निर्मिती, स्थिती बदल, A4 प्रिंट व अहवाल निर्यातीची अचूक वेळेसह ऑडिट लॉगमध्ये नोंद ठेवली जाते.'
                : 'Every creation, status modification, print, and export operation is logged with timestamp and user ID.'}
            </p>
          </div>

          <div className="bg-teal-50/60 border border-teal-200 rounded-xl p-3.5 space-y-1">
            <div className="flex items-center gap-2 text-teal-900 font-bold text-xs">
              <ShieldAlert className="w-4 h-4 text-teal-700" />
              <span>{isMr ? '५. अधिकृत बँक सीबीएस सीमा' : '5. CBS Boundary'}</span>
            </div>
            <p className="text-[11px] text-slate-600">
              {isMr 
                ? 'सर्व प्रत्यक्ष आर्थिक देवाणघेवाण फक्त स्टेट बँक ऑफ इंडियाच्या अधिकृत कोअर बँकिंग प्रणाली (CBS) द्वारेच होते.'
                : 'Financial debits and credits execute only through official SBI CBS infrastructure.'}
            </p>
          </div>

          <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-3.5 space-y-1">
            <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              <span>{isMr ? '६. अधिकृत प्रिंट व शिक्का' : '6. Official Sealed Prints'}</span>
            </div>
            <p className="text-[11px] text-slate-600">
              {isMr 
                ? 'प्रत्येक A4 अर्ज व पावतीवर स्वामी समर्थ बँकिंग पॉईंटचा अधिकृत कोड, दिनांक व स्वाक्षरी जागा असते.'
                : 'Certified A4 print format including operator acknowledgement seal and branch verification slip.'}
            </p>
          </div>

        </div>

        {/* Current Active Role Switcher */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-700">
            <span className="font-semibold">{isMr ? 'वर्तमान सक्रिय वापरकर्ता पद / रोल:' : 'Active Role:'}</span>
            <span className="bg-[#002a54] text-white px-2.5 py-1 rounded-md font-bold">
              {currentRole}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">{isMr ? 'पद बदला:' : 'Switch Role:'}</span>
            {[
              'गणेश हळकुडे (केंद्र संचालक/ऑपरेटर)',
              'शाखा व्यवस्थापक (SBI तुळजापूर)',
              'काउंटर सहाय्यक'
            ].map(r => (
              <button
                key={r}
                type="button"
                onClick={() => onChangeRole(r)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition ${currentRole === r ? 'bg-blue-700 text-white border-blue-700' : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'}`}
              >
                {r.split(' ')[0]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Daily Automated JSON Backup Card */}
      {backupSettings && onDownloadBackupNow && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-blue-50 text-blue-700 rounded-xl border border-blue-100">
                <HardDriveDownload className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900">
                    {isMr ? 'दैनिक JSON बॅकअप व स्वयंचलित सूचना' : 'Automated Daily JSON Backup'}
                  </h2>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      isBackedUpToday
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : 'bg-amber-100 text-amber-900 border border-amber-300'
                    }`}
                  >
                    {isBackedUpToday
                      ? isMr ? 'आजचा बॅकअप पूर्ण ✓' : 'Backed Up Today ✓'
                      : isMr ? 'आजचा बॅकअप बाकी' : 'Backup Pending Today'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isMr
                    ? `दररोज ${formatReminderTimeLabel(backupSettings.reminderHour, backupSettings.reminderMinute)} नंतर सर्व अर्ज व बँक व्यवहार नोंदींचा JSON बॅकअप डाउनलोड करण्याची सूचना मिळते.`
                    : `Automatically prompts at ${formatReminderTimeLabel(backupSettings.reminderHour, backupSettings.reminderMinute)} daily to export all applications and transaction logs as JSON.`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {onTriggerTestBackupPrompt && (
                <button
                  type="button"
                  onClick={onTriggerTestBackupPrompt}
                  className="px-3 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold rounded-lg border border-amber-300 flex items-center gap-1.5 cursor-pointer transition"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>{isMr ? 'सूचना चाचणी' : 'Test Prompt'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onDownloadBackupNow}
                className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isMr ? 'JSON बॅकअप डाउनलोड' : 'Download JSON'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-slate-50 rounded-xl p-3 border border-slate-200">
            <div className="flex items-center gap-2 text-slate-700">
              <Clock className="w-4 h-4 text-slate-500" />
              <span>
                {backupSettings.lastBackupAt
                  ? `${isMr ? 'शेवटचा यशस्वी बॅकअप:' : 'Last backup:'} ${new Date(backupSettings.lastBackupAt).toLocaleString(isMr ? 'mr-IN' : 'en-IN')}`
                  : isMr
                    ? 'अद्याप एकही बॅकअप डाउनलोड केलेला नाही'
                    : 'No local backup downloaded yet'}
              </span>
            </div>

            {onUpdateBackupSettings && (
              <div className="flex items-center gap-2">
                <span className="text-slate-600 font-semibold">
                  {isMr ? 'सूचना वेळ:' : 'Prompt Time:'}
                </span>
                <select
                  value={`${backupSettings.reminderHour}:${backupSettings.reminderMinute}`}
                  onChange={(e) => {
                    const [h, m] = e.target.value.split(':').map(Number);
                    onUpdateBackupSettings({
                      reminderHour: h,
                      reminderMinute: m,
                      dismissedDate: null,
                      snoozedUntil: null
                    });
                  }}
                  className="px-2 py-1 bg-white border border-slate-300 rounded-md text-xs font-mono font-bold text-slate-900"
                >
                  <option value="17:0">05:00 PM</option>
                  <option value="18:0">06:00 PM</option>
                  <option value="19:0">07:00 PM</option>
                  <option value="20:0">08:00 PM</option>
                  <option value="21:0">09:00 PM</option>
                </select>
                <button
                  type="button"
                  onClick={() => onUpdateBackupSettings({ enabled: !backupSettings.enabled })}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                    backupSettings.enabled
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {backupSettings.enabled ? 'ON' : 'OFF'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Portal Login & Password Management Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-slate-100 text-[#002a54] rounded-xl border border-slate-200">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                {isMr ? 'बँकिंग सेवा लॉगिन आयडी व पासवर्ड सेटिंग्ज' : 'Banking Seva Login & Password Settings'}
              </h2>
              <p className="text-xs text-slate-500">
                {isMr
                  ? `सक्रिय लॉगिन आयडी: ${getPortalLoginId()} · पासवर्ड रीसेट मोबाईल: ${getRecoveryMobile()}`
                  : `Active Login ID: ${getPortalLoginId()} · Reset Mobile: ${getRecoveryMobile()}`}
              </p>
            </div>
          </div>
        </div>

        {credFeedback && (
          <div
            role="alert"
            className={`p-3 rounded-xl text-xs font-semibold border ${
              credFeedback.type === 'error'
                ? 'bg-rose-50 text-rose-900 border-rose-200'
                : 'bg-emerald-50 text-emerald-900 border-emerald-200'
            }`}
          >
            {credFeedback.text}
          </div>
        )}

        <form onSubmit={handleSavePortalCreds} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              {isMr ? 'सध्याचा पासवर्ड' : 'Current Password'}
            </label>
            <input
              type="password"
              value={currPwd}
              onChange={(e) => setCurrPwd(e.target.value)}
              placeholder="••••"
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-900 focus:outline-none focus:border-[#002a54]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              {isMr ? 'नवीन लॉगिन आयडी' : 'New Login ID'}
            </label>
            <input
              type="text"
              value={newUserId}
              onChange={(e) => setNewUserId(e.target.value)}
              placeholder="admin"
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-900 focus:outline-none focus:border-[#002a54]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              {isMr ? 'रीसेट मोबाईल नंबर' : 'Reset Mobile No.'}
            </label>
            <input
              type="tel"
              maxLength={14}
              value={recoveryMobileInput}
              onChange={(e) => setRecoveryMobileInput(e.target.value)}
              placeholder="9028428009"
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono font-medium text-slate-900 focus:outline-none focus:border-[#002a54]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              {isMr ? 'नवीन पासवर्ड' : 'New Password'}
            </label>
            <input
              type="password"
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              placeholder={isMr ? 'किमान ४ अक्षरे' : 'Min 4 chars'}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-900 focus:outline-none focus:border-[#002a54]"
            />
          </div>
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                {isMr ? 'पुन्हा टाका' : 'Confirm'}
              </label>
              <input
                type="password"
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                placeholder="••••"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-900 focus:outline-none focus:border-[#002a54]"
              />
            </div>
            <button
              type="submit"
              className="px-3.5 py-2 bg-[#002a54] hover:bg-[#083b6e] text-white text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap"
            >
              {isMr ? 'बदला' : 'Save'}
            </button>
          </div>
        </form>
      </div>

      {/* Audit Log Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 flex items-center justify-between border-b border-slate-200">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Database className="w-4 h-4 text-blue-700" />
              <span>{isMr ? 'प्रणाली ऑडिट लॉग (System Audit Trail)' : 'System Audit Trail'}</span>
            </h2>
            <p className="text-xs text-slate-500">
              {isMr ? 'प्रणालीत झालेल्या प्रत्येक बदलाची तारीख व वेळ नोंदी' : 'Time-stamped audit records of all user actions'}
            </p>
          </div>

          <span className="text-xs font-mono font-bold bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg">
            {auditLogs.length} {isMr ? 'नोंदी' : 'logs'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">ऑडिट क्र.</th>
                <th className="px-4 py-3">दिनांक व वेळ</th>
                <th className="px-4 py-3">कृती (Action)</th>
                <th className="px-4 py-3">तपशील (Details)</th>
                <th className="px-4 py-3">वापरकर्ता</th>
                <th className="px-4 py-3">पद</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800">
              {auditLogs.map(log => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono font-bold text-blue-900">{log.id}</td>
                  <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString('mr-IN')}
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-semibold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                      {log.actionMr}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{log.detailsMr}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{log.user}</td>
                  <td className="px-4 py-3">
                    <span className="text-[10px] bg-blue-50 text-blue-800 border border-blue-200 px-2 py-0.5 rounded font-bold">
                      {log.role}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};
