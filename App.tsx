import React, { useState, useEffect } from 'react';
import { BankingApplication, AuditLogItem, ApplicationStatus, CashbookEntry, ServiceSector, KioskTransaction } from './types/banking';
import { INITIAL_APPLICATIONS, INITIAL_AUDIT_LOGS, INITIAL_CASHBOOK_ENTRIES } from './data/mockInitialApplications';
import { INITIAL_KIOSK_TRANSACTIONS, KO_ID_DEFAULT, REPORT_DATE_DEFAULT } from './data/mockKioskTransactions';
import { HeaderNav, MainTabType } from './components/HeaderNav';
import { DashboardView } from './components/DashboardView';
import { ApplicationsTableView } from './components/ApplicationsTableView';
import { ApplicationFormModal } from './components/ApplicationFormModal';
import { ApplicationDetailsModal } from './components/ApplicationDetailsModal';
import { A4PrintModal } from './components/A4PrintModal';
import { ReportsView } from './components/ReportsView';
import { GrievancePortalView } from './components/GrievancePortalView';
import { AuditSecurityView } from './components/AuditSecurityView';
import { PrivateCashbookModal } from './components/PrivateCashbookModal';
import { ReceiptPromptModal } from './components/ReceiptPromptModal';
import { ExcelUploadModal } from './components/ExcelUploadModal';
import { KioskTransactionPivotView, UploadedPivotBatch } from './components/KioskTransactionPivotView';
import { KioskTransactionVerifyView } from './components/KioskTransactionVerifyView';
import { KioskTargetMenuView } from './components/KioskTargetMenuView';
import { BachatGatView } from './components/BachatGatView';
import { MutualFundToolkitView } from './components/MutualFundToolkitView';
import { KioskInvestigationFlag, getKioskTxnFlagKey } from './utils/kioskTransactionAuditor';
import { DailyBackupPrompt, DailyBackupManagerModal } from './components/DailyBackupPrompt';
import {
  BackupSettings,
  loadBackupSettings,
  saveBackupSettings,
  getLocalDateKey,
  shouldTriggerEodBackupPrompt,
  buildFullSystemBackupPayload,
  downloadSystemJsonBackup
} from './utils/dailyBackupUtils';
import { ShieldCheck, CheckCircle2, AlertCircle, Landmark, ArrowLeft, Languages } from 'lucide-react';
import { PortalLoginPage } from './components/PortalLoginPage';
import {
  getPortalSessionMeta,
  PortalSessionMeta,
  setPortalAuthenticated,
  clearPortalAuthentication,
  touchPortalSessionActivity
} from './utils/portalAuthUtils';
import { AutoLogoutReason } from './utils/sessionTimeout';
import { useSessionTimeout } from './hooks/useSessionTimeout';

const STORAGE_KEY_APPS = 'swami_samarth_banking_apps_v1';
const STORAGE_KEY_AUDIT = 'swami_samarth_banking_audit_v1';
const STORAGE_KEY_CASHBOOK = 'banking_cashbook_ledger_v1';
const STORAGE_KEY_SECTOR = 'swami_samarth_active_sector_v1';
const STORAGE_KEY_KIOSK_TXNS = 'swami_samarth_kiosk_txns_v1';
const STORAGE_KEY_KO_FLAGS = 'swami_samarth_ko_investigation_flags_v1';

export default function App() {
  // Language toggle: default Marathi
  const [lang, setLang] = useState<'mr' | 'en'>('mr');
  const isMr = lang === 'mr';

  // Full-Page Banking Seva Login & Password Gate
  const [portalSessionMeta, setPortalSessionMeta] = useState<PortalSessionMeta | null>(() =>
    getPortalSessionMeta()
  );
  const [portalLogoutReason, setPortalLogoutReason] = useState<AutoLogoutReason | null>(null);
  const isAuthenticated = portalSessionMeta !== null;
  const authenticatedUser = portalSessionMeta?.username || null;
  const [directBachatGatMode, setDirectBachatGatMode] = useState<boolean>(false);

  // 2-Sector State: 'bank' (बँक सेवा) vs 'grampanchayat' (ग्रामपंचायत)
  const [activeSector, setActiveSector] = useState<ServiceSector>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SECTOR);
      if (saved === 'bank' || saved === 'grampanchayat') return saved;
    } catch (e) {
      console.error('Failed to load sector', e);
    }
    return 'bank';
  });

  // Mobile menu
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Active Main Tab
  const [currentTab, setCurrentTab] = useState<MainTabType>('dashboard');

  // Applications State with localStorage
  const [applications, setApplications] = useState<BankingApplication[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_APPS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((app: BankingApplication) =>
            app.ifscCode === 'SBIN0000492' ? { ...app, ifscCode: 'SBIN0003674' } : app
          );
        }
      }
    } catch (e) {
      console.error('Failed to load apps from localStorage', e);
    }
    return INITIAL_APPLICATIONS;
  });

  // Audit Logs State with localStorage
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_AUDIT);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to load audit logs from localStorage', e);
    }
    return INITIAL_AUDIT_LOGS;
  });

  // Current Role
  const [currentRole, setCurrentRole] = useState('गणेश हळकुडे (केंद्र संचालक/ऑपरेटर)');

  // Operator Private Cashbook State (₹10 service fee & expense ledger - private, not on main page)
  const [cashbookEntries, setCashbookEntries] = useState<CashbookEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CASHBOOK);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to load cashbook entries from localStorage', e);
    }
    return INITIAL_CASHBOOK_ENTRIES;
  });
  const [isCashbookOpen, setIsCashbookOpen] = useState(false);
  const [cashbookInitialSection, setCashbookInitialSection] = useState<'ledger' | 'cash_menu'>('ledger');

  // Kiosk Banking Transactions State with localStorage (normalized dateKey per row)
  const [kioskTransactions, setKioskTransactions] = useState<KioskTransaction[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_KIOSK_TXNS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((t: KioskTransaction) => ({
            ...t,
            dateKey:
              t.dateKey && /^\d{2}-\d{2}-\d{4}$/.test(t.dateKey)
                ? t.dateKey
                : t.dateTime && /^\d{2}-\d{2}-\d{4}/.test(t.dateTime)
                  ? t.dateTime.slice(0, 10)
                  : REPORT_DATE_DEFAULT
          }));
        }
      }
    } catch (e) {
      console.error('Failed to load kiosk transactions from localStorage', e);
    }
    return INITIAL_KIOSK_TRANSACTIONS;
  });
  const [lastImportedKioskBatch, setLastImportedKioskBatch] = useState<UploadedPivotBatch | null>(null);

  // Manual investigation flags for deviating/suspicious Kiosk transactions (persisted in localStorage)
  const [investigationFlags, setInvestigationFlags] = useState<Record<string, KioskInvestigationFlag>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_KO_FLAGS);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to load KO investigation flags', e);
    }
    return {};
  });

  // Modal States
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [formInitialServiceId, setFormInitialServiceId] = useState<string | undefined>(undefined);

  const [selectedAppForDetails, setSelectedAppForDetails] = useState<BankingApplication | null>(null);
  const [selectedAppForPrint, setSelectedAppForPrint] = useState<BankingApplication | null>(null);
  const [printModalInitialMode, setPrintModalInitialMode] = useState<'letter' | 'receipt' | 'drd_certificate'>('letter');
  const [receiptPromptApp, setReceiptPromptApp] = useState<BankingApplication | null>(null);
  const [isExcelUploadOpen, setIsExcelUploadOpen] = useState(false);

  // Automated Daily End-of-Day JSON Backup Notification State
  const [backupSettings, setBackupSettings] = useState<BackupSettings>(() => loadBackupSettings());
  const [isEodBackupPromptVisible, setIsEodBackupPromptVisible] = useState(false);
  const [isBackupManagerOpen, setIsBackupManagerOpen] = useState(false);

  // Notification Toast
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'info' | 'error' } | null>(null);

  const showToast = (text: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Persist applications
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_APPS, JSON.stringify(applications));
    } catch (e) {
      console.error('Error saving apps to localStorage', e);
    }
  }, [applications]);

  // Persist audit logs
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_AUDIT, JSON.stringify(auditLogs));
    } catch (e) {
      console.error('Error saving audit logs to localStorage', e);
    }
  }, [auditLogs]);

  // Persist cashbook entries
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CASHBOOK, JSON.stringify(cashbookEntries));
    } catch (e) {
      console.error('Error saving cashbook to localStorage', e);
    }
  }, [cashbookEntries]);

  // Persist active sector
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SECTOR, activeSector);
    } catch (e) {
      console.error('Error saving sector to localStorage', e);
    }
  }, [activeSector]);

  // Persist kiosk transactions
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_KIOSK_TXNS, JSON.stringify(kioskTransactions));
    } catch (e) {
      console.error('Error saving kiosk transactions to localStorage', e);
    }
  }, [kioskTransactions]);

  // Persist KO investigation flags
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_KO_FLAGS, JSON.stringify(investigationFlags));
    } catch (e) {
      console.error('Error saving KO investigation flags to localStorage', e);
    }
  }, [investigationFlags]);

  // Persist backup settings
  useEffect(() => {
    saveBackupSettings(backupSettings);
  }, [backupSettings]);

  // Automated End-of-Day backup check (runs on mount, settings change, and every 30s)
  useEffect(() => {
    const checkEodBackup = () => {
      if (shouldTriggerEodBackupPrompt(backupSettings, new Date())) {
        setIsEodBackupPromptVisible(true);
      }
    };
    checkEodBackup();
    const timer = window.setInterval(checkEodBackup, 30000);
    return () => window.clearInterval(timer);
  }, [backupSettings]);

  const isBackedUpToday = backupSettings.lastBackupDate === getLocalDateKey();

  const handleUpdateBackupSettings = (patch: Partial<BackupSettings>) => {
    setBackupSettings(prev => ({ ...prev, ...patch }));
  };

  const handleDownloadSystemBackup = () => {
    const now = new Date();
    const todayKey = getLocalDateKey(now);
    const payload = buildFullSystemBackupPayload({
      applications,
      kioskTransactions,
      auditLogs,
      cashbookEntries,
      exportedBy: currentRole
    });
    const fileName = downloadSystemJsonBackup(payload);

    setBackupSettings(prev => ({
      ...prev,
      lastBackupDate: todayKey,
      lastBackupAt: now.toISOString(),
      lastBackupFileName: fileName,
      dismissedDate: null,
      snoozedUntil: null
    }));
    setIsEodBackupPromptVisible(false);

    const backupAudit: AuditLogItem = {
      id: `AUD-${Date.now().toString().slice(-4)}`,
      timestamp: now.toISOString(),
      actionMr: 'दैनिक JSON बॅकअप डाउनलोड',
      detailsMr: `बँकिंग सेवा प्रणालीचा संपूर्ण बॅकअप (${applications.length} अर्ज, ${kioskTransactions.length} बँक व्यवहार नोंदी) '${fileName}' फाईलमध्ये डाउनलोड केला.`,
      user: currentRole,
      role: currentRole.includes('व्यवस्थापक') ? 'व्यवस्थापक' : 'ऑपरेटर'
    };
    setAuditLogs(prev => [backupAudit, ...prev]);

    showToast(
      isMr
        ? `✓ दैनिक JSON बॅकअप '${fileName}' यशस्वीरीत्या डाउनलोड झाला!`
        : `✓ Daily JSON backup '${fileName}' downloaded!`,
      'success'
    );
  };

  const handleSnoozeBackupPrompt = () => {
    const snoozeMs = 30 * 60 * 1000;
    setBackupSettings(prev => ({
      ...prev,
      snoozedUntil: Date.now() + snoozeMs
    }));
    setIsEodBackupPromptVisible(false);
    showToast(
      isMr ? 'बॅकअप सूचना ३० मिनिटांसाठी पुढे ढकलली आहे.' : 'Backup reminder snoozed for 30 minutes.',
      'info'
    );
  };

  const handleDismissBackupPromptToday = () => {
    setBackupSettings(prev => ({
      ...prev,
      dismissedDate: getLocalDateKey()
    }));
    setIsEodBackupPromptVisible(false);
  };

  // Sector-filtered counts for navigation badges
  const sectorApps = applications.filter(a => (a.sector || 'bank') === activeSector);
  const pendingCount = sectorApps.filter(a => a.status === 'pending').length;
  const grievanceCount = sectorApps.filter(a => a.serviceCategory === 'grievance' || a.serviceCategory === 'gp_grievance').length;

  // Handlers
  const handleOpenNewForm = (serviceId?: string) => {
    setFormInitialServiceId(serviceId);
    setIsFormModalOpen(true);
  };

  // "पावती सेव केल्या नंतर अर्ज तयार व्हावा"
  const handleSaveApplication = (newApp: BankingApplication, printImmediately: boolean) => {
    const nowIso = new Date().toISOString();
    setApplications(prev => [newApp, ...prev]);

    // Automatically record the ₹10 receipt fee in operator private cashbook
    if (newApp.receiptNumber) {
      const feeEntry: CashbookEntry = {
        id: `CB-${Date.now().toString().slice(-4)}`,
        timestamp: nowIso,
        date: nowIso.slice(0, 10),
        type: 'income',
        amount: 10,
        title: `पावती क्र. ${newApp.receiptNumber}: अर्ज सेवा शुल्क - ${newApp.applicantName}`,
        category: 'app_fee',
        categoryNameMr: 'अर्ज सेवा शुल्क (₹१०)',
        paymentMode: 'cash',
        applicationId: newApp.id,
        receiptId: newApp.receiptNumber,
        notes: `पावती क्र. ${newApp.receiptNumber} सेव्ह करून अर्ज तयार केला. रोख रु. १०/- जमा.`
      };

      setCashbookEntries(prev => {
        const filtered = prev.filter(e => e.receiptId !== newApp.receiptNumber);
        return [feeEntry, ...filtered];
      });
    }

    // Add Audit Log
    const newAuditLog: AuditLogItem = {
      id: `AUD-${Date.now().toString().slice(-4)}`,
      timestamp: nowIso,
      actionMr: 'पावती सेव्ह व अर्ज तयार केला',
      detailsMr: `पावती क्र. ${newApp.receiptNumber || 'N/A'} सेव्ह करून अर्ज क्र. ${newApp.id} (${newApp.serviceTitleMr} - ${newApp.applicantName}) तयार केला. रु. १०/- हिशोबात जमा.`,
      user: currentRole,
      role: currentRole.includes('व्यवस्थापक') ? 'व्यवस्थापक' : 'ऑपरेटर',
      applicationId: newApp.id
    };
    setAuditLogs(prev => [newAuditLog, ...prev]);

    setIsFormModalOpen(false);

    showToast(
      isMr 
        ? `पावती क्र. ${newApp.receiptNumber} सेव्ह झाली व अर्ज क्र. ${newApp.id} तयार झाला! (रु. १०/- हिशोबात जमा)` 
        : `Receipt saved & application ${newApp.id} created! (₹10 added to cashbook)`,
      'success'
    );

    if (printImmediately) {
      setPrintModalInitialMode('letter');
      setSelectedAppForPrint(newApp);
    }
  };

  // एक्सेल फाईलद्वारे ग्राहक माहिती व अर्ज बल्क आयात (Excel Bulk Customer Import)
  const handleImportApplicationsFromExcel = (newApps: BankingApplication[], feeEntries: CashbookEntry[]) => {
    setApplications(prev => [...newApps, ...prev]);

    if (feeEntries.length > 0) {
      setCashbookEntries(prev => [...feeEntries, ...prev]);
    }

    // Add Audit Log
    const newAuditLog: AuditLogItem = {
      id: `AUD-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toISOString(),
      actionMr: 'एक्सेल बल्क ग्राहक आयात',
      detailsMr: `एक्सेल फाईलद्वारे ${newApps.length} ग्राहक अर्ज व माहिती प्रणालीत नोंदवली.` + (feeEntries.length > 0 ? ` एकूण रु. ${feeEntries.length * 10}/- संचालक हिशोब वहीत जमा.` : ''),
      user: currentRole,
      role: currentRole.includes('व्यवस्थापक') ? 'व्यवस्थापक' : 'ऑपरेटर'
    };
    setAuditLogs(prev => [newAuditLog, ...prev]);

    showToast(
      isMr 
        ? `✓ ${newApps.length} ग्राहकांची माहिती यशस्वीरीत्या आयात झाली!` + (feeEntries.length > 0 ? ` (रु. ${feeEntries.length * 10}/- हिशोबात जमा)` : '')
        : `✓ ${newApps.length} customer records imported successfully!`,
      'success'
    );
  };

  // 2. नंतर त्याचे 10 रुपये हिशोब मध्ये जोडा (पावती तयार करणे)
  const handleGenerateReceipt = (applicationId: string) => {
    const app = applications.find(a => a.id === applicationId);
    if (!app) return;

    const receiptNumber = app.receiptNumber || `REC-2026-${app.id.slice(-4)}`;
    const nowIso = new Date().toISOString();

    const updatedApp: BankingApplication = {
      ...app,
      receiptNumber,
      receiptGeneratedAt: nowIso,
      receiptAmount: 10,
      receiptStatus: 'issued',
      history: [
        ...app.history,
        {
          timestamp: nowIso,
          status: app.status,
          note: `अधिकृत ग्राहक पावती क्र. ${receiptNumber} तयार झाली. सेवा शुल्क रु. १०/- रोख प्राप्त व हिशोबात जमा.`,
          updatedBy: currentRole
        }
      ]
    };

    // Update application state
    setApplications(prev => prev.map(a => a.id === applicationId ? updatedApp : a));

    // Update active modal states if open
    setSelectedAppForDetails(prev => (prev && prev.id === applicationId ? updatedApp : prev));
    setSelectedAppForPrint(prev => (prev && prev.id === applicationId ? updatedApp : prev));

    // Add ₹10 fee into private cashbook ledger
    const feeEntry: CashbookEntry = {
      id: `CB-${Date.now().toString().slice(-4)}`,
      timestamp: nowIso,
      date: nowIso.slice(0, 10),
      type: 'income',
      amount: 10,
      title: `पावती क्र. ${receiptNumber}: अर्ज सेवा शुल्क - ${app.applicantName}`,
      category: 'app_fee',
      categoryNameMr: 'अर्ज सेवा शुल्क (₹१०)',
      paymentMode: 'cash',
      applicationId: app.id,
      receiptId: receiptNumber,
      notes: `पावती क्र. ${receiptNumber} रोख प्राप्त रु. १०/-`
    };

    setCashbookEntries(prev => {
      const filtered = prev.filter(e => e.receiptId !== receiptNumber && !(e.applicationId === app.id && e.category === 'app_fee'));
      return [feeEntry, ...filtered];
    });

    // Add Audit Log
    const newAuditLog: AuditLogItem = {
      id: `AUD-${Date.now().toString().slice(-4)}`,
      timestamp: nowIso,
      actionMr: 'पावती तयार केली',
      detailsMr: `अर्ज क्र. ${app.id} साठी पावती क्र. ${receiptNumber} तयार केली व रु. १०/- हिशोबात जमा केले.`,
      user: currentRole,
      role: currentRole.includes('व्यवस्थापक') ? 'व्यवस्थापक' : 'ऑपरेटर',
      applicationId: app.id
    };
    setAuditLogs(prev => [newAuditLog, ...prev]);

    showToast(
      isMr 
        ? `पावती क्र. ${receiptNumber} तयार झाली! (रु. १०/- हिशोबात जमा केले)` 
        : `Receipt ${receiptNumber} created! (Rs. 10 added to cashbook)`,
      'success'
    );

    // Open print modal directly in receipt mode
    setPrintModalInitialMode('receipt');
    setSelectedAppForPrint(updatedApp);
  };

  // 3. ती पावती डिलिट पन करता यावी व डिलिट केली की रक्कम पावती प्रमाणे रक्कम पन कमी व्हावी
  const handleDeleteReceipt = (applicationId: string, receiptNumber: string) => {
    const nowIso = new Date().toISOString();

    // Update application state: clear receiptNumber and set status to cancelled
    setApplications(prev => prev.map(a => {
      if (a.id === applicationId) {
        return {
          ...a,
          receiptNumber: undefined,
          receiptGeneratedAt: undefined,
          receiptAmount: undefined,
          receiptStatus: 'cancelled',
          history: [
            ...a.history,
            {
              timestamp: nowIso,
              status: a.status,
              note: `पावती क्र. ${receiptNumber} डिलिट केली. हिशोबातून रु. १०/- वजा करण्यात आले.`,
              updatedBy: currentRole
            }
          ]
        };
      }
      return a;
    }));

    // Update active modal states if open
    setSelectedAppForDetails(prev => {
      if (prev && prev.id === applicationId) {
        return {
          ...prev,
          receiptNumber: undefined,
          receiptGeneratedAt: undefined,
          receiptAmount: undefined,
          receiptStatus: 'cancelled'
        };
      }
      return prev;
    });

    setSelectedAppForPrint(prev => {
      if (prev && prev.id === applicationId) {
        return {
          ...prev,
          receiptNumber: undefined,
          receiptGeneratedAt: undefined,
          receiptAmount: undefined,
          receiptStatus: 'cancelled'
        };
      }
      return prev;
    });

    // CRITICAL: Deduct / remove matching receipt amount from cashbook
    setCashbookEntries(prev => prev.filter(entry => {
      if (entry.receiptId === receiptNumber) return false;
      if (entry.applicationId === applicationId && entry.category === 'app_fee') return false;
      return true;
    }));

    // Add Audit Log
    const newAuditLog: AuditLogItem = {
      id: `AUD-${Date.now().toString().slice(-4)}`,
      timestamp: nowIso,
      actionMr: 'पावती डिलिट केली',
      detailsMr: `पावती क्र. ${receiptNumber} डिलिट केली. हिशोबातून रु. १०/- वजा करण्यात आले.`,
      user: currentRole,
      role: currentRole.includes('व्यवस्थापक') ? 'व्यवस्थापक' : 'ऑपरेटर',
      applicationId
    };
    setAuditLogs(prev => [newAuditLog, ...prev]);

    showToast(
      isMr 
        ? `पावती क्र. ${receiptNumber} यशस्वीरीत्या डिलिट केली! हिशोबामधून रु. १०/- कमी करण्यात आले.` 
        : `Receipt ${receiptNumber} deleted! Rs. 10 deducted from cashbook.`,
      'info'
    );
  };

  const handleUpdateStatus = (id: string, newStatus: ApplicationStatus, note: string) => {
    setApplications(prev => prev.map(app => {
      if (app.id === id) {
        const updatedHistory = [
          ...app.history,
          {
            timestamp: new Date().toISOString(),
            status: newStatus,
            note: note || `स्थिती बदलून ${newStatus} केली.`,
            updatedBy: currentRole
          }
        ];
        return {
          ...app,
          status: newStatus,
          history: updatedHistory
        };
      }
      return app;
    }));

    // Update details modal if open
    setSelectedAppForDetails(prev => {
      if (prev && prev.id === id) {
        return {
          ...prev,
          status: newStatus,
          history: [
            ...prev.history,
            {
              timestamp: new Date().toISOString(),
              status: newStatus,
              note: note || `स्थिती बदलून ${newStatus} केली.`,
              updatedBy: currentRole
            }
          ]
        };
      }
      return prev;
    });

    // Add Audit Log
    const newAuditLog: AuditLogItem = {
      id: `AUD-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toISOString(),
      actionMr: 'स्थिती अपडेट',
      detailsMr: `अर्ज क्र. ${id} ची स्थिती '${newStatus}' करण्यात आली. शेरा: ${note}`,
      user: currentRole,
      role: currentRole.includes('व्यवस्थापक') ? 'व्यवस्थापक' : 'ऑपरेटर',
      applicationId: id
    };
    setAuditLogs(prev => [newAuditLog, ...prev]);

    showToast(isMr ? 'अर्जाची स्थिती अद्ययावत केली!' : 'Status updated successfully!', 'success');
  };

  const handleDeleteApplication = (id: string) => {
    setApplications(prev => prev.filter(app => app.id !== id));
    
    // Add Audit Log
    const newAuditLog: AuditLogItem = {
      id: `AUD-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toISOString(),
      actionMr: 'अर्ज हटवला',
      detailsMr: `अर्ज क्र. ${id} प्रणालीतून हटवण्यात आला.`,
      user: currentRole,
      role: currentRole.includes('व्यवस्थापक') ? 'व्यवस्थापक' : 'ऑपरेटर',
      applicationId: id
    };
    setAuditLogs(prev => [newAuditLog, ...prev]);

    if (selectedAppForDetails?.id === id) {
      setSelectedAppForDetails(null);
    }

    showToast(isMr ? `अर्ज क्र. ${id} हटवला गेला.` : `Application ${id} deleted.`, 'info');
  };

  const handleImportKioskTransactions = (newTxns: KioskTransaction[], dateKey?: string) => {
    const normalizedNewTxns = newTxns.map(t => ({
      ...t,
      dateKey:
        t.dateKey && /^\d{2}-\d{2}-\d{4}$/.test(t.dateKey)
          ? t.dateKey
          : t.dateTime && /^\d{2}-\d{2}-\d{4}/.test(t.dateTime)
            ? t.dateTime.slice(0, 10)
            : dateKey || REPORT_DATE_DEFAULT
    }));

    const importedDateSet = new Set<string>(
      normalizedNewTxns.map(t => t.dateKey as string).filter(Boolean)
    );
    if (dateKey && importedDateSet.size === 0) {
      importedDateSet.add(dateKey);
    }

    setKioskTransactions(prev => {
      if (importedDateSet.size > 0) {
        // Keep all other saved dates intact; replace only the imported date(s)
        const otherDateTxns = prev.filter(t => {
          const tDate =
            t.dateKey && /^\d{2}-\d{2}-\d{4}$/.test(t.dateKey)
              ? t.dateKey
              : t.dateTime && /^\d{2}-\d{2}-\d{4}/.test(t.dateTime)
                ? t.dateTime.slice(0, 10)
                : REPORT_DATE_DEFAULT;
          return !importedDateSet.has(tDate);
        });
        return [...otherDateTxns, ...normalizedNewTxns];
      }
      return normalizedNewTxns;
    });

    const datesLabel = Array.from(importedDateSet).join(', ') || dateKey || REPORT_DATE_DEFAULT;
    const koId = normalizedNewTxns[0]?.cspId || KO_ID_DEFAULT;
    const sortedDates = Array.from(importedDateSet).sort();
    setLastImportedKioskBatch({
      fileName: `KO_Report_${koId}_${datesLabel}.pdf`,
      koId,
      fromDate: sortedDates[0],
      toDate: sortedDates[sortedDates.length - 1],
      datesFound: sortedDates,
      transactions: normalizedNewTxns,
      uploadedAt: new Date().toISOString(),
      savedToRegister: true
    });
    // Add Audit Log
    const newAuditLog: AuditLogItem = {
      id: `AUD-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toISOString(),
      actionMr: 'बँक पीडीएफ अहवाल आयात (Date-wise Save)',
      detailsMr: `बँक व्यवहार अहवाल अपलोड करून तारीख ${datesLabel} चे एकूण ${normalizedNewTxns.length} व्यवहार पडताळणीसह जतन केले.`,
      user: currentRole,
      role: currentRole.includes('व्यवस्थापक') ? 'व्यवस्थापक' : 'ऑपरेटर',
      applicationId: `KO-${koId}`
    };
    setAuditLogs(prev => [newAuditLog, ...prev]);
    showToast(
      isMr
        ? `तारीख ${datesLabel} चे ${normalizedNewTxns.length} व्यवहार सुरक्षित सेव्ह केले!`
        : `${normalizedNewTxns.length} transactions saved for date ${datesLabel}!`,
      'success'
    );
  };

  const handleDeleteKioskDate = (dateKey: string) => {
    setKioskTransactions(prev =>
      prev.filter(t => {
        const tDate =
          t.dateKey && /^\d{2}-\d{2}-\d{4}$/.test(t.dateKey)
            ? t.dateKey
            : t.dateTime && /^\d{2}-\d{2}-\d{4}/.test(t.dateTime)
              ? t.dateTime.slice(0, 10)
              : REPORT_DATE_DEFAULT;
        return tDate !== dateKey;
      })
    );
    const newAuditLog: AuditLogItem = {
      id: `AUD-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toISOString(),
      actionMr: 'बँक तारीख डेटा हटवला',
      detailsMr: `तारीख ${dateKey} चे जतन केलेले बँक व्यवहार हटवण्यात आले.`,
      user: currentRole,
      role: currentRole.includes('व्यवस्थापक') ? 'व्यवस्थापक' : 'ऑपरेटर',
      applicationId: `KO-${KO_ID_DEFAULT}`
    };
    setAuditLogs(prev => [newAuditLog, ...prev]);
    showToast(
      isMr ? `तारीख ${dateKey} चा डेटा हटवण्यात आला.` : `Saved transactions for ${dateKey} deleted.`,
      'info'
    );
  };

  const handleToggleInvestigationFlag = (txn: KioskTransaction, customNote?: string) => {
    const key = getKioskTxnFlagKey(txn);
    const alreadyFlagged = Boolean(investigationFlags[key]);

    setInvestigationFlags(prev => {
      const next = { ...prev };
      if (next[key]) {
        delete next[key];
      } else {
        next[key] = {
          flaggedAt: new Date().toISOString(),
          note: customNote
        };
      }
      return next;
    });

    if (!alreadyFlagged) {
      const flagAudit: AuditLogItem = {
        id: `AUD-${Date.now().toString().slice(-4)}`,
        timestamp: new Date().toISOString(),
        actionMr: 'कियोस्क व्यवहार तपासणी फ्लॅग',
        detailsMr: `Sr #${txn.srNo} (${txn.typeOfTransaction} • ₹${txn.amount.toLocaleString('en-IN')}) जवळून तपासणीसाठी फ्लॅग केला.${customNote ? ` (${customNote})` : ''}`,
        user: currentRole,
        role: currentRole.includes('व्यवस्थापक') ? 'व्यवस्थापक' : 'ऑपरेटर',
        applicationId: `KO-${txn.cspId || KO_ID_DEFAULT}`
      };
      setAuditLogs(prev => [flagAudit, ...prev]);
      showToast(
        isMr
          ? `⚑ Sr #${txn.srNo} (₹${txn.amount.toLocaleString('en-IN')}) तपासणीसाठी फ्लॅग केला!`
          : `⚑ Flagged Sr #${txn.srNo} (₹${txn.amount.toLocaleString('en-IN')}) for investigation!`,
        'info'
      );
    } else {
      showToast(
        isMr ? `Sr #${txn.srNo} चा तपासणी फ्लॅग काढला.` : `Removed investigation flag on Sr #${txn.srNo}.`,
        'info'
      );
    }
  };

  const handlePortalLoginSuccess = (username: string, rememberMe: boolean) => {
    const meta = setPortalAuthenticated(username, rememberMe);
    setPortalSessionMeta(meta);
    setPortalLogoutReason(null);
    const loginAudit: AuditLogItem = {
      id: `AUD-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toISOString(),
      actionMr: 'बँकिंग सेवा पोर्टल लॉगिन',
      detailsMr: `ऑपरेटर आयडी "${username}" द्वारे बँकिंग सेवा प्रणालीत यशस्वी प्रवेश केला.`,
      user: currentRole,
      role: currentRole.includes('व्यवस्थापक') ? 'व्यवस्थापक' : 'ऑपरेटर'
    };
    setAuditLogs(prev => [loginAudit, ...prev]);
    showToast(
      isMr ? `✓ बँकिंग सेवा मध्ये स्वागत आहे (${username})` : `✓ Signed in to Banking Seva (${username})`,
      'success'
    );
  };

  const handlePortalLogout = (autoReason?: AutoLogoutReason) => {
    const reasonText =
      autoReason === 'idle_timeout'
        ? '५ मिनिटे निष्क्रियतेमुळे ऑटोमॅटिक लॉगआउट केले.'
        : autoReason === 'max_session'
        ? '३० मिनिटांचा कमाल लॉगिन कालावधी पूर्ण झाल्यामुळे ऑटोमॅटिक लॉगआउट केले.'
        : 'बँकिंग सेवा पोर्टल लॉक केले.';

    const logoutAudit: AuditLogItem = {
      id: `AUD-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toISOString(),
      actionMr: autoReason ? 'ऑटोमॅटिक सुरक्षा लॉगआउट' : 'बँकिंग सेवा पोर्टल लॉक / लॉगआउट',
      detailsMr: `ऑपरेटर "${authenticatedUser || 'admin'}": ${reasonText}`,
      user: currentRole,
      role: currentRole.includes('व्यवस्थापक') ? 'व्यवस्थापक' : 'ऑपरेटर'
    };
    setAuditLogs(prev => [logoutAudit, ...prev]);
    clearPortalAuthentication();
    setPortalSessionMeta(null);
    setPortalLogoutReason(autoReason || null);
    setMobileMenuOpen(false);
    setIsCashbookOpen(false);
    setIsFormModalOpen(false);
    setSelectedAppForDetails(null);
    setSelectedAppForPrint(null);
    setIsExcelUploadOpen(false);
    setIsBackupManagerOpen(false);
  };

  useSessionTimeout({
    enabled: isAuthenticated,
    loginAtMs: portalSessionMeta?.loginAtMs ?? null,
    initialLastActivityMs: portalSessionMeta?.lastActivityAtMs ?? null,
    onTouchStorage: touchPortalSessionActivity,
    onTimeout: reason => handlePortalLogout(reason)
  });

  const handlePortalCredentialsUpdated = (newUsername: string) => {
    const credAudit: AuditLogItem = {
      id: `AUD-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toISOString(),
      actionMr: 'पोर्टल लॉगिन व पासवर्ड बदल',
      detailsMr: `बँकिंग सेवा लॉगिन आयडी "${newUsername}" व पासवर्ड यशस्वीरीत्या अपडेट केला.`,
      user: currentRole,
      role: currentRole.includes('व्यवस्थापक') ? 'व्यवस्थापक' : 'ऑपरेटर'
    };
    setAuditLogs(prev => [credAudit, ...prev]);
    if (isAuthenticated) {
      setPortalSessionMeta(prev => (prev ? { ...prev, username: newUsername } : prev));
      showToast(
        isMr ? `✓ लॉगिन आयडी व पासवर्ड अपडेट झाला (${newUsername})` : `✓ Login credentials updated (${newUsername})`,
        'success'
      );
    }
  };

  const handlePasswordResetViaMobile = (username: string, maskedMobile: string) => {
    const resetAudit: AuditLogItem = {
      id: `AUD-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toISOString(),
      actionMr: 'मोबाईलद्वारे पासवर्ड रीसेट',
      detailsMr: `नोंदणीकृत मोबाईल नंबर (${maskedMobile}) सत्यापित करून ऑपरेटर "${username}" चा पासवर्ड रीसेट केला.`,
      user: currentRole,
      role: currentRole.includes('व्यवस्थापक') ? 'व्यवस्थापक' : 'ऑपरेटर'
    };
    setAuditLogs(prev => [resetAudit, ...prev]);
  };

  if (!isAuthenticated) {
    if (directBachatGatMode) {
      return (
        <div className="min-h-screen bg-slate-100 flex flex-col font-sans">
          <header className="no-print bg-[#002a54] text-white border-b border-[#003d7a] sticky top-0 z-40">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setDirectBachatGatMode(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold border border-white/20 transition cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{isMr ? 'बँकिंग सेवा लॉगिन' : 'Banking Seva Login'}</span>
                </button>
                <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold">
                  <Landmark className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>{isMr ? 'बचत गट मेनू' : 'Bachat Gat Menu'}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setLang(prev => (prev === 'mr' ? 'en' : 'mr'))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-semibold border border-white/20 transition cursor-pointer"
              >
                <Languages className="w-3.5 h-3.5 text-amber-300" />
                <span>{isMr ? 'मराठी' : 'EN'}</span>
              </button>
            </div>
          </header>

          <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
            <BachatGatView lang={lang} />
          </main>
        </div>
      );
    }

    return (
      <PortalLoginPage
        lang={lang}
        onToggleLang={() => setLang(prev => (prev === 'mr' ? 'en' : 'mr'))}
        onLoginSuccess={(username, rememberMe) => {
          setDirectBachatGatMode(false);
          handlePortalLoginSuccess(username, rememberMe);
        }}
        onCredentialsChanged={handlePortalCredentialsUpdated}
        onPasswordResetViaMobile={handlePasswordResetViaMobile}
        onOpenBachatGatDirect={() => {
          setPortalLogoutReason(null);
          setDirectBachatGatMode(true);
        }}
        autoLogoutReason={portalLogoutReason}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans">
      
      {/* Top Main Navigation with Dual Sector Toggle & Global Search */}
      <HeaderNav
        currentTab={currentTab}
        onTabChange={(tab) => {
          if (tab === 'new_form') {
            handleOpenNewForm();
          } else {
            setCurrentTab(tab);
          }
        }}
        activeSector={activeSector}
        onSectorChange={(sector) => {
          setActiveSector(sector);
          if (sector !== 'bank' && currentTab === 'mutual_fund') {
            setCurrentTab('dashboard');
          }
        }}
        pendingCount={pendingCount}
        grievanceCount={grievanceCount}
        lang={lang}
        onToggleLang={() => setLang(prev => prev === 'mr' ? 'en' : 'mr')}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        onOpenCashbook={() => {
          setCashbookInitialSection('ledger');
          setIsCashbookOpen(true);
        }}
        applications={applications}
        onSelectApplication={(app) => setSelectedAppForDetails(app)}
        onOpenPrint={(app, mode) => {
          setPrintModalInitialMode(mode || 'letter');
          setSelectedAppForPrint(app);
        }}
        onOpenExcelUpload={() => setIsExcelUploadOpen(true)}
        onOpenBackupManager={() => setIsBackupManagerOpen(true)}
        isBackedUpToday={isBackedUpToday}
        onLogout={() => handlePortalLogout()}
        authenticatedUser={authenticatedUser}
      />

      {/* Main App Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        
        {/* Toast Alert */}
        {toastMessage && (
          <div className="no-print fixed top-16 right-5 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl shadow-xl text-xs sm:text-sm font-bold text-white transition animate-in slide-in-from-top-4 bg-slate-900 border border-slate-700">
            {toastMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <AlertCircle className="w-4 h-4 text-amber-400" />
            )}
            <span>{toastMessage.text}</span>
          </div>
        )}

        {/* View Router based on currentTab */}
        {currentTab === 'dashboard' && (
          <DashboardView
            applications={applications}
            kioskTransactions={kioskTransactions}
            activeSector={activeSector}
            onSectorChange={setActiveSector}
            onOpenNewForm={handleOpenNewForm}
            onSelectApplication={(app) => setSelectedAppForDetails(app)}
            onNavigateToTab={(tabId) => setCurrentTab(tabId as MainTabType)}
            investigationFlags={investigationFlags}
            onToggleInvestigationFlag={handleToggleInvestigationFlag}
            lang={lang}
          />
        )}

        {currentTab === 'all' && (
          <ApplicationsTableView
            applications={applications}
            activeSector={activeSector}
            initialStatusFilter="all"
            onSelectApplication={(app) => setSelectedAppForDetails(app)}
            onOpenPrint={(app, mode) => {
              setPrintModalInitialMode(mode || 'letter');
              setSelectedAppForPrint(app);
            }}
            onOpenNewForm={() => handleOpenNewForm()}
            onOpenExcelUpload={() => setIsExcelUploadOpen(true)}
            lang={lang}
          />
        )}

        {currentTab === 'pending' && (
          <ApplicationsTableView
            applications={applications}
            activeSector={activeSector}
            initialStatusFilter="pending"
            onSelectApplication={(app) => setSelectedAppForDetails(app)}
            onOpenPrint={(app, mode) => {
              setPrintModalInitialMode(mode || 'letter');
              setSelectedAppForPrint(app);
            }}
            onOpenNewForm={() => handleOpenNewForm()}
            onOpenExcelUpload={() => setIsExcelUploadOpen(true)}
            lang={lang}
          />
        )}

        {currentTab === 'approved' && (
          <ApplicationsTableView
            applications={applications}
            activeSector={activeSector}
            initialStatusFilter="approved"
            onSelectApplication={(app) => setSelectedAppForDetails(app)}
            onOpenPrint={(app, mode) => {
              setPrintModalInitialMode(mode || 'letter');
              setSelectedAppForPrint(app);
            }}
            onOpenNewForm={() => handleOpenNewForm()}
            onOpenExcelUpload={() => setIsExcelUploadOpen(true)}
            lang={lang}
          />
        )}

        {currentTab === 'completed' && (
          <ApplicationsTableView
            applications={applications}
            activeSector={activeSector}
            initialStatusFilter="completed"
            onSelectApplication={(app) => setSelectedAppForDetails(app)}
            onOpenPrint={(app, mode) => {
              setPrintModalInitialMode(mode || 'letter');
              setSelectedAppForPrint(app);
            }}
            onOpenNewForm={() => handleOpenNewForm()}
            onOpenExcelUpload={() => setIsExcelUploadOpen(true)}
            lang={lang}
          />
        )}

        {currentTab === 'grievance' && (
          <GrievancePortalView
            applications={applications}
            activeSector={activeSector}
            onOpenNewForm={handleOpenNewForm}
            onSelectApplication={(app) => setSelectedAppForDetails(app)}
            onOpenPrint={(app) => {
              setPrintModalInitialMode('letter');
              setSelectedAppForPrint(app);
            }}
            lang={lang}
          />
        )}

        {currentTab === 'reports' && (
          <ReportsView
            applications={applications}
            activeSector={activeSector}
            onOpenPrint={(app, mode) => {
              setPrintModalInitialMode(mode || 'letter');
              setSelectedAppForPrint(app);
            }}
            onOpenExcelUpload={() => setIsExcelUploadOpen(true)}
            lang={lang}
          />
        )}

        {currentTab === 'security' && (
          <AuditSecurityView
            auditLogs={auditLogs}
            currentRole={currentRole}
            onChangeRole={(role) => {
              setCurrentRole(role);
              showToast(isMr ? `वापरकर्ता पद बदलले: ${role}` : `Role switched to ${role}`, 'info');
            }}
            lang={lang}
            backupSettings={backupSettings}
            onUpdateBackupSettings={handleUpdateBackupSettings}
            onDownloadBackupNow={handleDownloadSystemBackup}
            onTriggerTestBackupPrompt={() => setIsEodBackupPromptVisible(true)}
            onCredentialsUpdated={handlePortalCredentialsUpdated}
          />
        )}

        {currentTab === 'txn_audit_pivot' && (
          <KioskTransactionPivotView
            transactions={kioskTransactions}
            lastImportedBatch={lastImportedKioskBatch}
            onBatchUploaded={(batch) => setLastImportedKioskBatch(batch)}
            onImportTransactions={handleImportKioskTransactions}
            investigationFlags={investigationFlags}
            onToggleInvestigationFlag={handleToggleInvestigationFlag}
            lang={lang}
          />
        )}

        {currentTab === 'txn_verification' && (
          <KioskTransactionVerifyView
            transactions={kioskTransactions}
            lastImportedBatch={lastImportedKioskBatch}
            onBatchUploaded={(batch) => setLastImportedKioskBatch(batch)}
            onImportTransactions={handleImportKioskTransactions}
            lang={lang}
          />
        )}

        {currentTab === 'txn_targets' && (
          <KioskTargetMenuView
            transactions={kioskTransactions}
            lastImportedBatch={lastImportedKioskBatch}
            onNavigateToPivot={() => setCurrentTab('txn_audit_pivot')}
            lang={lang}
          />
        )}

        {currentTab === 'mutual_fund' && activeSector === 'bank' && (
          <MutualFundToolkitView lang={lang} />
        )}

      </main>

      {/* Modals */}
      {isFormModalOpen && (
        <ApplicationFormModal
          initialServiceId={formInitialServiceId}
          activeSector={activeSector}
          existingApps={applications}
          onSave={handleSaveApplication}
          onClose={() => setIsFormModalOpen(false)}
          lang={lang}
        />
      )}

      {selectedAppForDetails && (
        <ApplicationDetailsModal
          application={selectedAppForDetails}
          onClose={() => setSelectedAppForDetails(null)}
          onUpdateStatus={handleUpdateStatus}
          onOpenPrint={(app) => {
            setPrintModalInitialMode('letter');
            setSelectedAppForDetails(null);
            setSelectedAppForPrint(app);
          }}
          onDelete={handleDeleteApplication}
          lang={lang}
          onGenerateReceipt={handleGenerateReceipt}
          onDeleteReceipt={handleDeleteReceipt}
        />
      )}

      {selectedAppForPrint && (
        <A4PrintModal
          application={selectedAppForPrint}
          onClose={() => setSelectedAppForPrint(null)}
          lang={lang}
          initialMode={printModalInitialMode}
          onGenerateReceipt={handleGenerateReceipt}
          onDeleteReceipt={handleDeleteReceipt}
        />
      )}

      {/* Explicit Receipt Prompt Modal after creating an application */}
      {receiptPromptApp && (
        <ReceiptPromptModal
          application={receiptPromptApp}
          onGenerateReceipt={(appId) => {
            handleGenerateReceipt(appId);
            setReceiptPromptApp(null);
          }}
          onSkip={() => {
            setReceiptPromptApp(null);
            showToast(isMr ? 'पावती नंतर तयार करू शकता. (हिशोबात पैसे जोडले नाहीत)' : 'Receipt skipped. No fee recorded in cashbook.', 'info');
          }}
          lang={lang}
        />
      )}

      {/* Operator Private Cashbook Modal (PIN-protected, completely hidden from customers) */}
      {isCashbookOpen && (
        <PrivateCashbookModal
          cashbookEntries={cashbookEntries}
          kioskTransactions={kioskTransactions}
          initialSection={cashbookInitialSection}
          onDailyCashSaved={(info) => {
            const cashAudit: AuditLogItem = {
              id: `AUD-${Date.now().toString().slice(-4)}`,
              timestamp: new Date().toISOString(),
              actionMr: 'रोख रक्कम व अनामत दैनंदिन सेव',
              detailsMr: `तारीख ${info.dateKey}: DENO CASH ₹${info.denoCashTotal.toLocaleString('en-IN')}, TOTAL CASH ₹${info.totalCashGrand.toLocaleString('en-IN')}, जादा अनामत ₹${info.anamatTotal.toLocaleString('en-IN')}, निव्वळ रोख ₹${info.netOwnCash.toLocaleString('en-IN')} सेव केले.`,
              user: currentRole,
              role: currentRole.includes('व्यवस्थापक') ? 'व्यवस्थापक' : 'ऑपरेटर',
              applicationId: `CASH-${info.dateKey}`
            };
            setAuditLogs(prev => [cashAudit, ...prev]);
            showToast(
              isMr
                ? `✓ तारीख ${info.dateKey} चा रोख व जादा अनामत व्यवहार सेव झाला!`
                : `✓ Saved daily cash & deposit register for ${info.dateKey}!`,
              'success'
            );
          }}
          onAddEntry={(entryData) => {
            const newEntry: CashbookEntry = {
              ...entryData,
              id: `CB-${Date.now().toString().slice(-4)}`,
              timestamp: new Date().toISOString()
            };
            setCashbookEntries(prev => [newEntry, ...prev]);
            showToast(isMr ? 'हिशोब नोंद यशस्वीरीत्या जतन केली!' : 'Cashbook entry saved!', 'success');
          }}
          onDeleteEntry={(id) => {
            const entryToDelete = cashbookEntries.find(e => e.id === id);
            if (entryToDelete && (entryToDelete.applicationId || entryToDelete.receiptId)) {
              // Also clear receipt on application
              setApplications(prev => prev.map(a => {
                if (a.id === entryToDelete.applicationId || a.receiptNumber === entryToDelete.receiptId) {
                  return {
                    ...a,
                    receiptNumber: undefined,
                    receiptGeneratedAt: undefined,
                    receiptAmount: undefined,
                    receiptStatus: 'cancelled'
                  };
                }
                return a;
              }));
            }
            setCashbookEntries(prev => prev.filter(e => e.id !== id));
            showToast(isMr ? 'नोंद हटवण्यात आली व रक्कम कमी झाली.' : 'Entry deleted and amount deducted.', 'info');
          }}
          onClose={() => setIsCashbookOpen(false)}
          lang={lang}
        />
      )}

      {/* Excel Customer Data Upload & Import Modal */}
      {isExcelUploadOpen && (
        <ExcelUploadModal
          existingApps={applications}
          onImportApplications={handleImportApplicationsFromExcel}
          onClose={() => setIsExcelUploadOpen(false)}
          lang={lang}
        />
      )}

      {/* Automated End-of-Day Daily JSON Backup Prompt */}
      <DailyBackupPrompt
        visible={isEodBackupPromptVisible}
        applicationsCount={applications.length}
        transactionsCount={kioskTransactions.length}
        auditLogsCount={auditLogs.length}
        cashbookCount={cashbookEntries.length}
        reminderHour={backupSettings.reminderHour}
        reminderMinute={backupSettings.reminderMinute}
        onDownloadBackup={handleDownloadSystemBackup}
        onSnooze={handleSnoozeBackupPrompt}
        onDismissToday={handleDismissBackupPromptToday}
        lang={lang}
      />

      {/* Daily Backup Manager & Settings Modal */}
      <DailyBackupManagerModal
        isOpen={isBackupManagerOpen}
        onClose={() => setIsBackupManagerOpen(false)}
        settings={backupSettings}
        onUpdateSettings={handleUpdateBackupSettings}
        onDownloadBackupNow={handleDownloadSystemBackup}
        onTriggerTestPrompt={() => setIsEodBackupPromptVisible(true)}
        applicationsCount={applications.length}
        transactionsCount={kioskTransactions.length}
        auditLogsCount={auditLogs.length}
        cashbookCount={cashbookEntries.length}
        lang={lang}
      />

      {/* Footer */}
      <footer className="no-print bg-[#001f3f] text-slate-300 py-6 border-t border-slate-700 mt-12 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center md:text-left">
            <div className="flex items-center justify-center md:justify-start gap-2 text-white font-bold text-sm">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              <span>{isMr ? 'बँकिंग सेवा व्यवस्थापन ई-प्रणाली • ग्राहक सेवा केंद्र (CSP)' : 'Banking Services Management • Customer Service Point'}</span>
            </div>
            <p className="text-slate-400">
              {isMr ? 'सर्व बँकिंग अर्ज, सेवा, पावती व तक्रार निवारण व्यवस्थापन' : 'All Banking Applications, Receipts & Grievance Redressal'}
            </p>
          </div>

          <div className="text-center md:text-right space-y-1 text-[11px] text-slate-400">
            <div className="flex items-center justify-center md:justify-end gap-1 text-emerald-400">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>सुरक्षित व प्रमाणित बँकिंग ई-प्रणाली</span>
            </div>
            <p>कोणताही OTP, PIN किंवा पासवर्ड विचारला जात नाही. सर्व हक्क राखीव © 2026</p>
          </div>
        </div>
      </footer>

    </div>
  );
}
