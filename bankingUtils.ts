import { BankingApplication, ApplicationStatus } from '../types/banking';

export function generateApplicationId(existingApps: BankingApplication[], sector: 'bank' | 'grampanchayat' = 'bank'): string {
  const currentYear = new Date().getFullYear();
  const prefix = sector === 'grampanchayat' ? 'GP' : 'SSBP';
  let maxSeq = sector === 'grampanchayat' ? 5 : 47;
  
  for (const app of existingApps) {
    if (app.id.startsWith(prefix)) {
      const parts = app.id.split('-');
      if (parts.length === 3) {
        const seq = parseInt(parts[2], 10);
        if (!isNaN(seq) && seq > maxSeq) {
          maxSeq = seq;
        }
      }
    }
  }
  
  const nextSeq = maxSeq + 1;
  const padded = nextSeq.toString().padStart(4, '0');
  return `${prefix}-${currentYear}-${padded}`;
}

export function maskAccountNumber(acc: string, _showFull = true): string {
  if (!acc) return '';
  return acc;
}

export function formatDateTimeMarathi(isoString?: string): string {
  const date = isoString ? new Date(isoString) : new Date();
  
  const monthsMr = [
    'जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून',
    'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर'
  ];
  
  const day = date.getDate().toString().padStart(2, '0');
  const month = monthsMr[date.getMonth()];
  const year = date.getFullYear();
  
  let hours = date.getHours();
  const minutes = date.getMinutes().toString().padStart(2, '0');
  const ampm = hours >= 12 ? 'दुपारी / संध्याकाळी' : 'सकाळी';
  if (hours > 12) hours -= 12;
  if (hours === 0) hours = 12;
  
  return `${day} ${month} ${year}, ${ampm} ${hours.toString().padStart(2, '0')}:${minutes}`;
}

export function getStatusBadgeInfo(status: ApplicationStatus, isMr = true) {
  switch (status) {
    case 'pending':
      return {
        label: isMr ? 'प्रलंबित' : 'Pending',
        bg: 'bg-amber-100 text-amber-900 border-amber-300',
        badgeBg: 'bg-amber-500',
        icon: 'Clock'
      };
    case 'under_review':
      return {
        label: isMr ? 'तपासणीत' : 'Under Review',
        bg: 'bg-blue-100 text-blue-900 border-blue-300',
        badgeBg: 'bg-blue-600',
        icon: 'Eye'
      };
    case 'approved':
      return {
        label: isMr ? 'मंजूर' : 'Approved',
        bg: 'bg-indigo-100 text-indigo-900 border-indigo-300',
        badgeBg: 'bg-indigo-600',
        icon: 'Check'
      };
    case 'completed':
      return {
        label: isMr ? 'पूर्ण झालेले' : 'Completed',
        bg: 'bg-emerald-100 text-emerald-900 border-emerald-300',
        badgeBg: 'bg-emerald-600',
        icon: 'CheckCircle2'
      };
    case 'rejected':
      return {
        label: isMr ? 'नाकारलेले' : 'Rejected',
        bg: 'bg-rose-100 text-rose-900 border-rose-300',
        badgeBg: 'bg-rose-600',
        icon: 'XCircle'
      };
    default:
      return {
        label: status,
        bg: 'bg-slate-100 text-slate-800 border-slate-300',
        badgeBg: 'bg-slate-500',
        icon: 'HelpCircle'
      };
  }
}

export function exportApplicationsToCSV(applications: BankingApplication[], filename = 'SBI_Tuljapur_Banking_Report.csv') {
  // UTF-8 BOM for Microsoft Excel Devanagari Marathi support
  const BOM = '\uFEFF';
  
  const headers = [
    'अर्ज क्रमांक (App ID)',
    'तारीख (Date)',
    'सेवेचे नाव (Service)',
    'वर्गवारी (Category)',
    'अर्जदाराचे नाव (Applicant Name)',
    'वडिलांचे/पतीचे नाव (Guardian)',
    'मोबाईल क्रमांक (Mobile)',
    'खाते क्रमांक (Account No)',
    'बँक शाखा (Branch)',
    'सध्याची स्थिती (Status)',
    'ऑपरेटर (Operator)',
    'कारण / शेरा (Reason)'
  ];

  const rows = applications.map(app => {
    const statusMr = app.status === 'pending' ? 'प्रलंबित'
      : app.status === 'under_review' ? 'तपासणीत'
      : app.status === 'approved' ? 'मंजूर'
      : app.status === 'completed' ? 'पूर्ण झालेले' : 'नाकारलेले';

    return [
      `"${app.id}"`,
      `"${app.formattedDateMr}"`,
      `"${app.serviceTitleMr}"`,
      `"${app.categoryNameMr}"`,
      `"${app.applicantName}"`,
      `"${app.guardianName}"`,
      `"${app.mobileNumber}"`,
      `"'${app.accountNumber}"`, // apostrophe ensures Excel doesn't scientific-notation large account numbers
      `"${app.branchName}"`,
      `"${statusMr}"`,
      `"${app.operatorName}"`,
      `"${(app.reason || '').replace(/"/g, '""')}"`
    ].join(',');
  });

  const csvContent = BOM + [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function formatWhatsAppPhone(mobileNumber: string): string {
  const digits = (mobileNumber || '').replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  if (digits.length > 10) return digits;
  return '';
}

export function buildWhatsAppShareUrl(mobileNumber: string, messageText: string): string {
  const phone = formatWhatsAppPhone(mobileNumber);
  const encoded = encodeURIComponent(messageText);
  return phone ? `https://wa.me/${phone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function generateApplicationWhatsAppTemplate(
  app: BankingApplication,
  mode: 'status' | 'receipt',
  isMr: boolean = true
): string {
  const statusInfo = getStatusBadgeInfo(app.status, isMr);
  const latestHistoryNote =
    app.history && app.history.length > 0 ? app.history[app.history.length - 1].note : '';
  const centerTitle = app.sector === 'grampanchayat'
    ? (isMr ? 'ग्रामपंचायत ई-सेवा केंद्र, तुळजापूर' : 'Gram Panchayat e-Seva Center, Tuljapur')
    : (isMr ? 'स्वामी समर्थ बँकिंग सेवा केंद्र, तुळजापूर' : 'Swami Samarth Banking Services Center, Tuljapur');

  if (mode === 'receipt') {
    const receiptNo = app.receiptNumber || (isMr ? 'प्रलंबित (जारी नाही)' : 'Not Issued Yet');
    const feeAmount = app.receiptAmount ?? app.serviceFee ?? 10;
    const receiptDate = app.receiptGeneratedAt
      ? new Date(app.receiptGeneratedAt).toLocaleString(isMr ? 'mr-IN' : 'en-IN')
      : app.formattedDateMr;

    if (isMr) {
      return [
        `*${centerTitle}*`,
        `🧾 *अधिकृत ग्राहक पावती तपशील*`,
        `--------------------------------`,
        `• अर्जदाराचे नाव: *${app.applicantName}*`,
        `• अर्ज क्रमांक: *${app.id}*`,
        `• पावती क्रमांक: *${receiptNo}*`,
        `• सेवा: ${app.serviceTitleMr}`,
        `• सेवा शुल्क: *₹${feeAmount}/-* (${app.receiptNumber ? 'प्राप्त ✓' : 'प्रलंबित'})`,
        `• दिनांक व वेळ: ${receiptDate}`,
        `• सध्याची स्थिती: *${statusInfo.label}*`,
        `• ऑपरेटर: ${app.operatorName}`,
        `--------------------------------`,
        `अर्जाच्या अधिक माहितीसाठी केंद्राशी संपर्क साधावा. धन्यवाद!`
      ].join('\n');
    }

    return [
      `*${centerTitle}*`,
      `🧾 *Official Customer Receipt Details*`,
      `--------------------------------`,
      `• Applicant: *${app.applicantName}*`,
      `• Application ID: *${app.id}*`,
      `• Receipt No.: *${receiptNo}*`,
      `• Service: ${app.serviceTitleEn || app.serviceTitleMr}`,
      `• Service Fee: *₹${feeAmount}/-* (${app.receiptNumber ? 'Paid ✓' : 'Pending'})`,
      `• Date & Time: ${receiptDate}`,
      `• Current Status: *${statusInfo.label}*`,
      `• Operator: ${app.operatorName}`,
      `--------------------------------`,
      `Thank you for visiting our service center.`
    ].join('\n');
  }

  // 'status' mode
  if (isMr) {
    return [
      `*${centerTitle}*`,
      `📋 *अर्ज स्थिती अद्ययावत माहिती*`,
      `--------------------------------`,
      `नमस्कार *${app.applicantName}*,`,
      `तुमच्या अर्जाची सद्यस्थिती खालीलप्रमाणे आहे:`,
      `• अर्ज क्रमांक: *${app.id}*`,
      `• सेवा: ${app.serviceTitleMr}`,
      `• दिनांक: ${app.formattedDateMr}`,
      `• सध्याची स्थिती: *${statusInfo.label}*`,
      app.receiptNumber ? `• पावती क्र.: *${app.receiptNumber}* (₹${app.receiptAmount || 10}/-)` : null,
      latestHistoryNote ? `• शेरा: ${latestHistoryNote}` : null,
      `--------------------------------`,
      `अधिक माहितीसाठी सेवा केंद्राशी संपर्क साधावा. धन्यवाद!`
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    `*${centerTitle}*`,
    `📋 *Application Status Update*`,
    `--------------------------------`,
    `Dear *${app.applicantName}*,`,
    `Here is the latest update on your application:`,
    `• Application ID: *${app.id}*`,
    `• Service: ${app.serviceTitleEn || app.serviceTitleMr}`,
    `• Date: ${app.formattedDateMr}`,
    `• Current Status: *${statusInfo.label}*`,
    app.receiptNumber ? `• Receipt No.: *${app.receiptNumber}* (₹${app.receiptAmount || 10}/-)` : null,
    latestHistoryNote ? `• Remark: ${latestHistoryNote}` : null,
    `--------------------------------`,
    `Please contact our center for any assistance. Thank you!`
  ]
    .filter(Boolean)
    .join('\n');
}

