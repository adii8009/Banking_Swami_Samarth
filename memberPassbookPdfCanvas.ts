import jsPDF from 'jspdf';
import { BachatGatMember, BachatGatState, BachatGatTxnType } from '../types/bachatGat';
import {
  buildMemberDigitalPassbook,
  calcMonthlyLoanInterest,
  DigitalPassbookData,
  formatMonthKeyMr,
  getTodayIsoDate
} from './bachatGatUtils';
import { buildZipBlob, ZipFileEntry } from './zipBuilder';

const A4_PX_W = 1240;
const A4_PX_H = 1754;
const MARGIN_X = 56;
const MARGIN_TOP = 54;
const MARGIN_BOTTOM = 64;
const CONTENT_W = A4_PX_W - MARGIN_X * 2; // 1128px
const MAX_Y = A4_PX_H - MARGIN_BOTTOM;   // 1690px

const FONT_SANS = '"Noto Sans Devanagari", "Kohinoor Devanagari", "Segoe UI", system-ui, Arial, sans-serif';
const FONT_MONO = '"JetBrains Mono", "Consolas", "Courier New", monospace';

const yieldUi = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 0));

export const sanitizePdfFilenamePart = (raw: string): string => {
  const cleaned = raw
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\s+/g, '_');
  return cleaned || 'Member';
};

const getTxnLabelForPdf = (type: BachatGatTxnType, isMr: boolean): string => {
  if (isMr) {
    switch (type) {
      case 'share_deposit':
        return 'मासिक शेअर्स जमा';
      case 'loan_disbursed':
        return 'कर्ज वाटप';
      case 'loan_repayment':
        return 'कर्ज परतफेड (१% व्याज)';
      case 'fd_deposit':
        return 'FD ठेव (१०% वार्षिक)';
      case 'fd_withdrawal':
        return 'FD बंद / परतफेड';
      case 'dividend_payout':
        return 'वार्षिक डिविडंट / लाभांश वाटप';
      case 'bank_interest':
        return 'बँक व्याज जमा';
      case 'other_expense':
        return 'इतर खर्च';
    }
  }
  switch (type) {
    case 'share_deposit':
      return 'Share Deposit';
    case 'loan_disbursed':
      return 'Loan Disbursed';
    case 'loan_repayment':
      return 'Loan Repayment';
    case 'fd_deposit':
      return 'FD Deposit';
    case 'fd_withdrawal':
      return 'FD Closed';
    case 'dividend_payout':
      return 'Annual Dividend';
    case 'bank_interest':
      return 'Bank Interest';
    case 'other_expense':
      return 'Other Expense';
  }
};

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (ctx.measureText(word).width <= maxWidth) {
        current = word;
      } else {
        // Hard-break ultra-long token
        let slice = '';
        for (const ch of word) {
          if (ctx.measureText(slice + ch).width > maxWidth && slice) {
            lines.push(slice);
            slice = ch;
          } else {
            slice += ch;
          }
        }
        current = slice;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fillStyle?: string,
  strokeStyle?: string,
  lineWidth: number = 1.5
) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  if (strokeStyle) {
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = strokeStyle;
    ctx.stroke();
  }
}

function createFreshA4Canvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = A4_PX_W;
  canvas.height = A4_PX_H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, A4_PX_W, A4_PX_H);
  ctx.textBaseline = 'top';
  return { canvas, ctx };
}

function renderMemberPassbookCanvases(
  passbook: DigitalPassbookData,
  state: BachatGatState,
  selectedMonth: string,
  lang: 'mr' | 'en'
): HTMLCanvasElement[] {
  const isMr = lang === 'mr';
  const todayIso = getTodayIsoDate();
  const { member, summary, loans, fds, entriesChronological } = passbook;

  const pages: Array<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }> = [];

  const drawPageFooter = (
    ctx: CanvasRenderingContext2D,
    pageNo: number,
    totalMemberPages: number
  ) => {
    const footerY = A4_PX_H - 46;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, footerY - 8);
    ctx.lineTo(A4_PX_W - MARGIN_X, footerY - 8);
    ctx.stroke();

    ctx.font = `600 16px ${FONT_SANS}`;
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'left';
    ctx.fillText(
      `${state.config.groupName} · ${member.accountNumber} (${member.memberNo}. ${member.name})`,
      MARGIN_X,
      footerY
    );

    ctx.textAlign = 'right';
    ctx.fillText(
      isMr
        ? `पान ${pageNo} / ${totalMemberPages}`
        : `Page ${pageNo} of ${totalMemberPages}`,
      A4_PX_W - MARGIN_X,
      footerY
    );
    ctx.textAlign = 'left';
  };

  const startNewPage = (isContinuation: boolean): {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
    cursorY: number;
  } => {
    const { canvas, ctx } = createFreshA4Canvas();
    pages.push({ canvas, ctx });
    let y = MARGIN_TOP;

    if (!isContinuation) {
      // Full Passbook Header
      ctx.font = `800 18px ${FONT_SANS}`;
      ctx.fillStyle = '#002a54';
      ctx.textAlign = 'left';
      ctx.fillText(state.config.groupName.toUpperCase(), MARGIN_X, y);

      ctx.font = `700 17px ${FONT_SANS}`;
      ctx.textAlign = 'right';
      ctx.fillText(
        isMr ? 'वैयक्तिक डिजिटल पासबुक' : 'MEMBER DIGITAL PASSBOOK',
        A4_PX_W - MARGIN_X,
        y
      );
      ctx.textAlign = 'left';
      y += 26;

      const bankParts: string[] = [];
      if (state.config.bankNameBranch) bankParts.push(state.config.bankNameBranch);
      if (state.config.bankAccountNumber)
        bankParts.push(`Ac No. ${state.config.bankAccountNumber}`);
      if (state.config.ifscCode) bankParts.push(`IFSC: ${state.config.ifscCode}`);

      if (bankParts.length > 0) {
        ctx.font = `600 16px ${FONT_SANS}`;
        ctx.fillStyle = '#475569';
        ctx.fillText(bankParts.join('  ·  '), MARGIN_X, y);
      }
      ctx.font = `600 16px ${FONT_MONO}`;
      ctx.fillStyle = '#475569';
      ctx.textAlign = 'right';
      ctx.fillText(`${isMr ? 'दिनांक:' : 'Date:'} ${todayIso}`, A4_PX_W - MARGIN_X, y);
      ctx.textAlign = 'left';
      y += 28;

      // Navy divider
      ctx.fillStyle = '#002a54';
      ctx.fillRect(MARGIN_X, y, CONTENT_W, 3);
      y += 14;

      // Member Title Row
      ctx.font = `800 28px ${FONT_SANS}`;
      ctx.fillStyle = '#0f172a';
      ctx.fillText(`${member.memberNo}. ${member.name}`, MARGIN_X, y);

      ctx.font = `700 17px ${FONT_SANS}`;
      ctx.textAlign = 'right';
      ctx.fillStyle = summary.paidSelectedMonth ? '#047857' : '#b45309';
      ctx.fillText(
        `${formatMonthKeyMr(selectedMonth, lang)}: ${
          summary.paidSelectedMonth
            ? isMr ? 'जमा ✓' : 'Paid'
            : isMr ? 'बाकी' : 'Pending'
        }`,
        A4_PX_W - MARGIN_X,
        y + 6
      );
      ctx.textAlign = 'left';
      y += 38;

      const subDetails = [
        `${isMr ? 'खाते क्र.:' : 'Acct No:'} ${member.accountNumber}`,
        `${isMr ? 'सभासद ID:' : 'ID:'} ${member.id}`,
        member.mobile ? `${isMr ? 'मोबाईल:' : 'Mob:'} ${member.mobile}` : '',
        `${isMr ? 'नियमित शेअर्स:' : 'Monthly Share:'} ₹${state.config.monthlyShareAmount.toLocaleString('en-IN')}`
      ]
        .filter(Boolean)
        .join('    |    ');
      ctx.font = `600 16px ${FONT_SANS}`;
      ctx.fillStyle = '#475569';
      ctx.fillText(subDetails, MARGIN_X, y);
      y += 32;

      // 4-Metric Hairline Strip
      const stripH = 88;
      drawRoundedRect(ctx, MARGIN_X, y, CONTENT_W, stripH, 10, '#f8fafc', '#cbd5e1', 1.5);
      const colW = CONTENT_W / 4;
      for (let c = 1; c < 4; c++) {
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(MARGIN_X + colW * c, y);
        ctx.lineTo(MARGIN_X + colW * c, y + stripH);
        ctx.stroke();
      }

      const metrics = [
        {
          label: isMr ? 'एकूण जमा शेअर्स' : 'Total Shares',
          val: `₹${summary.totalSharesDeposited.toLocaleString('en-IN')}`,
          sub: `${summary.shareMonthsCount} ${isMr ? 'महिने' : 'months'}`,
          color: '#0f172a'
        },
        {
          label: isMr ? 'बाकी कर्ज (१%)' : 'Outstanding Loan',
          val: `₹${summary.activeLoanPrincipal.toLocaleString('en-IN')}`,
          sub: `${isMr ? 'मासिक १%:' : '1%/mo:'} ₹${summary.monthlyLoanInterestDue.toLocaleString('en-IN')}`,
          color: '#b45309'
        },
        {
          label: isMr ? 'सक्रिय FD (१०%)' : 'Active FD (10%)',
          val: `₹${summary.activeFdPrincipal.toLocaleString('en-IN')}`,
          sub: `${isMr ? 'वार्षिक:' : 'Yearly:'} ₹${summary.annualFdInterestExpected.toLocaleString('en-IN')}`,
          color: '#002a54'
        },
        {
          label: isMr ? 'डिविडंट / व्यवहार' : 'Dividend / Txns',
          val: `₹${summary.totalDividendReceived.toLocaleString('en-IN')}`,
          sub: `${passbook.counts.all} ${isMr ? 'एकूण नोंदी' : 'entries'}`,
          color: '#047857'
        }
      ];

      metrics.forEach((m, idx) => {
        const cx = MARGIN_X + colW * idx + 16;
        ctx.font = `700 15px ${FONT_SANS}`;
        ctx.fillStyle = '#64748b';
        ctx.fillText(m.label, cx, y + 12);

        ctx.font = `800 22px ${FONT_MONO}`;
        ctx.fillStyle = m.color;
        ctx.fillText(m.val, cx, y + 35);

        ctx.font = `600 14px ${FONT_SANS}`;
        ctx.fillStyle = '#64748b';
        ctx.fillText(m.sub, cx, y + 63);
      });

      y += stripH + 22;
    } else {
      // Compact continuation header
      ctx.font = `800 17px ${FONT_SANS}`;
      ctx.fillStyle = '#002a54';
      ctx.fillText(
        `${state.config.groupName} — ${member.memberNo}. ${member.name} (${member.accountNumber})`,
        MARGIN_X,
        y
      );
      ctx.font = `600 15px ${FONT_SANS}`;
      ctx.fillStyle = '#64748b';
      ctx.textAlign = 'right';
      ctx.fillText(
        isMr ? 'पासबुक व्यवहार (पुढील पान)' : 'Passbook Ledger (Contd.)',
        A4_PX_W - MARGIN_X,
        y
      );
      ctx.textAlign = 'left';
      y += 28;
      ctx.fillStyle = '#002a54';
      ctx.fillRect(MARGIN_X, y, CONTENT_W, 2);
      y += 16;
    }

    return { canvas, ctx, cursorY: y };
  };

  let pageState = startNewPage(false);

  const ensureSpace = (neededH: number): void => {
    if (pageState.cursorY + neededH > MAX_Y) {
      pageState = startNewPage(true);
    }
  };

  // Optional Active/Closed Loans Section
  if (loans.length > 0) {
    ensureSpace(88);
    let { ctx, cursorY: y } = pageState;

    ctx.font = `800 18px ${FONT_SANS}`;
    ctx.fillStyle = '#0f172a';
    ctx.fillText(
      isMr ? `कर्ज खाते तपशील (${loans.length})` : `Loan Accounts (${loans.length})`,
      MARGIN_X,
      y
    );
    y += 26;

    const lCols = [130, 418, 155, 165, 130, 130]; // sum = 1128
    const drawLoanTableHeader = (c: CanvasRenderingContext2D, topY: number): number => {
      c.fillStyle = '#f1f5f9';
      c.fillRect(MARGIN_X, topY, CONTENT_W, 34);
      c.strokeStyle = '#94a3b8';
      c.lineWidth = 1.2;
      c.strokeRect(MARGIN_X, topY, CONTENT_W, 34);
      const headers = [
        { text: isMr ? 'दिनांक' : 'Date', align: 'left' as const },
        { text: isMr ? 'तपशील / चेक / साक्षीदार' : 'Details', align: 'left' as const },
        { text: isMr ? 'मूळ कर्ज' : 'Principal', align: 'right' as const },
        { text: isMr ? 'बाकी मुद्दल' : 'Balance', align: 'right' as const },
        { text: isMr ? '१% व्याज' : '1%/mo', align: 'right' as const },
        { text: isMr ? 'स्थिती' : 'Status', align: 'center' as const }
      ];
      c.font = `700 15px ${FONT_SANS}`;
      c.fillStyle = '#334155';
      let x = MARGIN_X;
      headers.forEach((h, i) => {
        if (h.align === 'left') {
          c.textAlign = 'left';
          c.fillText(h.text, x + 10, topY + 9);
        } else if (h.align === 'right') {
          c.textAlign = 'right';
          c.fillText(h.text, x + lCols[i] - 10, topY + 9);
        } else {
          c.textAlign = 'center';
          c.fillText(h.text, x + lCols[i] / 2, topY + 9);
        }
        x += lCols[i];
      });
      c.textAlign = 'left';
      return topY + 34;
    };

    y = drawLoanTableHeader(ctx, y);
    pageState.cursorY = y;

    for (const loan of loans) {
      const detailText = loan.chequeNumber
        ? `${isMr ? 'बँक चेक क्र.:' : 'Bank Cheque:'} ${loan.chequeNumber}`
        : loan.witnessSummary || loan.notes || '-';
      pageState.ctx.font = `500 15px ${FONT_SANS}`;
      const detailLines = wrapCanvasText(pageState.ctx, detailText, lCols[1] - 20);
      const rowH = Math.max(36, detailLines.length * 20 + 16);

      if (pageState.cursorY + rowH > MAX_Y) {
        pageState = startNewPage(true);
        pageState.cursorY = drawLoanTableHeader(pageState.ctx, pageState.cursorY);
      }

      const c = pageState.ctx;
      const ry = pageState.cursorY;
      c.strokeStyle = '#cbd5e1';
      c.lineWidth = 1;
      c.strokeRect(MARGIN_X, ry, CONTENT_W, rowH);

      let x = MARGIN_X;
      c.font = `600 15px ${FONT_MONO}`;
      c.fillStyle = '#334155';
      c.fillText(loan.startDate, x + 10, ry + 10);
      x += lCols[0];

      c.font = `600 14.5px ${FONT_SANS}`;
      c.fillStyle = loan.chequeNumber ? '#002a54' : loan.witnessSummary ? '#92400e' : '#475569';
      detailLines.forEach((ln, li) => {
        c.fillText(ln, x + 10, ry + 9 + li * 20);
      });
      x += lCols[1];

      c.textAlign = 'right';
      c.font = `600 15px ${FONT_MONO}`;
      c.fillStyle = '#0f172a';
      c.fillText(`₹${loan.principal.toLocaleString('en-IN')}`, x + lCols[2] - 10, ry + 10);
      x += lCols[2];

      c.font = `800 15px ${FONT_MONO}`;
      c.fillStyle = '#b45309';
      c.fillText(
        `₹${loan.outstandingPrincipal.toLocaleString('en-IN')}`,
        x + lCols[3] - 10,
        ry + 10
      );
      x += lCols[3];

      const moInt = calcMonthlyLoanInterest(loan.outstandingPrincipal, loan.monthlyRatePct);
      c.font = `700 15px ${FONT_MONO}`;
      c.fillStyle = '#be123c';
      c.fillText(
        loan.status === 'active' ? `₹${moInt.toLocaleString('en-IN')}` : '-',
        x + lCols[4] - 10,
        ry + 10
      );
      x += lCols[4];

      c.textAlign = 'center';
      c.font = `700 15px ${FONT_SANS}`;
      c.fillStyle = loan.status === 'active' ? '#b45309' : '#047857';
      c.fillText(
        loan.status === 'active' ? (isMr ? 'सक्रिय' : 'Active') : isMr ? 'पूर्ण' : 'Closed',
        x + lCols[5] / 2,
        ry + 10
      );
      c.textAlign = 'left';

      pageState.cursorY += rowH;
    }

    pageState.cursorY += 20;
  }

  // Optional FDs mini-table if member has FDs
  if (fds.length > 0) {
    ensureSpace(88);
    let { ctx, cursorY: y } = pageState;
    ctx.font = `800 18px ${FONT_SANS}`;
    ctx.fillStyle = '#0f172a';
    ctx.fillText(
      isMr ? `FD ठेव तपशील · १०% वार्षिक (${fds.length})` : `Fixed Deposits (${fds.length})`,
      MARGIN_X,
      y
    );
    y += 26;

    const fCols = [160, 220, 230, 258, 130, 130]; // sum = 1128
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(MARGIN_X, y, CONTENT_W, 34);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(MARGIN_X, y, CONTENT_W, 34);
    const fHeaders = [
      { text: isMr ? 'दिनांक' : 'Date', align: 'left' as const },
      { text: isMr ? 'FD मुद्दल' : 'Principal', align: 'right' as const },
      { text: isMr ? 'आजपर्यंत व्याज' : 'Accrued Int.', align: 'right' as const },
      { text: isMr ? 'परिपक्वता रक्कम' : 'Maturity Val.', align: 'right' as const },
      { text: isMr ? 'मुदत' : 'Tenure', align: 'center' as const },
      { text: isMr ? 'स्थिती' : 'Status', align: 'center' as const }
    ];
    ctx.font = `700 15px ${FONT_SANS}`;
    ctx.fillStyle = '#334155';
    let fx = MARGIN_X;
    fHeaders.forEach((h, i) => {
      if (h.align === 'left') {
        ctx.textAlign = 'left';
        ctx.fillText(h.text, fx + 10, y + 9);
      } else if (h.align === 'right') {
        ctx.textAlign = 'right';
        ctx.fillText(h.text, fx + fCols[i] - 10, y + 9);
      } else {
        ctx.textAlign = 'center';
        ctx.fillText(h.text, fx + fCols[i] / 2, y + 9);
      }
      fx += fCols[i];
    });
    ctx.textAlign = 'left';
    y += 34;
    pageState.cursorY = y;

    for (const fd of fds) {
      const rowH = 36;
      if (pageState.cursorY + rowH > MAX_Y) {
        pageState = startNewPage(true);
      }
      const c = pageState.ctx;
      const ry = pageState.cursorY;
      c.strokeStyle = '#cbd5e1';
      c.lineWidth = 1;
      c.strokeRect(MARGIN_X, ry, CONTENT_W, rowH);

      let x = MARGIN_X;
      c.font = `600 15px ${FONT_MONO}`;
      c.fillStyle = '#334155';
      c.fillText(fd.startDate, x + 10, ry + 10);
      x += fCols[0];

      c.textAlign = 'right';
      c.font = `800 15px ${FONT_MONO}`;
      c.fillStyle = '#002a54';
      c.fillText(`₹${fd.principal.toLocaleString('en-IN')}`, x + fCols[1] - 10, ry + 10);
      x += fCols[1];

      const intVal = fd.status === 'closed' ? fd.settledInterest || 0 : fd.calc.accruedInterest;
      c.font = `700 15px ${FONT_MONO}`;
      c.fillStyle = '#047857';
      c.fillText(`₹${intVal.toLocaleString('en-IN')}`, x + fCols[2] - 10, ry + 10);
      x += fCols[2];

      const matVal =
        fd.status === 'closed'
          ? fd.principal + (fd.settledInterest || 0)
          : fd.calc.maturityValue;
      c.font = `800 15px ${FONT_MONO}`;
      c.fillStyle = '#0f172a';
      c.fillText(`₹${matVal.toLocaleString('en-IN')}`, x + fCols[3] - 10, ry + 10);
      x += fCols[3];

      c.textAlign = 'center';
      c.font = `600 15px ${FONT_SANS}`;
      c.fillStyle = '#475569';
      c.fillText(`${fd.tenureMonths} ${isMr ? 'महिने' : 'm'}`, x + fCols[4] / 2, ry + 10);
      x += fCols[4];

      c.font = `700 15px ${FONT_SANS}`;
      c.fillStyle = fd.status === 'active' ? '#047857' : '#64748b';
      c.fillText(
        fd.status === 'active' ? (isMr ? 'सक्रिय' : 'Active') : isMr ? 'बंद' : 'Closed',
        x + fCols[5] / 2,
        ry + 10
      );
      c.textAlign = 'left';

      pageState.cursorY += rowH;
    }

    pageState.cursorY += 20;
  }

  // Unified Chronological Passbook Ledger
  ensureSpace(120);
  pageState.ctx.font = `800 18px ${FONT_SANS}`;
  pageState.ctx.fillStyle = '#0f172a';
  pageState.ctx.fillText(
    isMr
      ? 'एकत्रित पासबुक व्यवहार नोंदवही (शेअर्स · कर्ज · FD · डिविडंट)'
      : 'Chronological Passbook Ledger — Shares, Loans, FDs & Dividend',
    MARGIN_X,
    pageState.cursorY
  );
  pageState.cursorY += 26;

  // Column widths sum = 1128
  const pCols = [52, 140, 386, 185, 195, 170];
  const drawLedgerHeader = (c: CanvasRenderingContext2D, topY: number): number => {
    c.fillStyle = '#f1f5f9';
    c.fillRect(MARGIN_X, topY, CONTENT_W, 38);
    c.strokeStyle = '#94a3b8';
    c.lineWidth = 1.4;
    c.strokeRect(MARGIN_X, topY, CONTENT_W, 38);

    const headers = [
      { text: '#', align: 'center' as const },
      { text: isMr ? 'दिनांक' : 'Date', align: 'left' as const },
      { text: isMr ? 'व्यवहाराचा तपशील व नोंद' : 'Particulars', align: 'left' as const },
      { text: isMr ? 'शेअर्स (शिल्लक)' : 'Shares (Bal)', align: 'right' as const },
      { text: isMr ? 'कर्ज (बाकी)' : 'Loan (Bal)', align: 'right' as const },
      { text: isMr ? 'FD (शिल्लक)' : 'FD (Bal)', align: 'right' as const }
    ];

    c.font = `700 15px ${FONT_SANS}`;
    c.fillStyle = '#1e293b';
    let x = MARGIN_X;
    headers.forEach((h, i) => {
      if (i > 0) {
        c.strokeStyle = '#cbd5e1';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(x, topY);
        c.lineTo(x, topY + 38);
        c.stroke();
      }
      if (h.align === 'center') {
        c.textAlign = 'center';
        c.fillText(h.text, x + pCols[i] / 2, topY + 11);
      } else if (h.align === 'left') {
        c.textAlign = 'left';
        c.fillText(h.text, x + 10, topY + 11);
      } else {
        c.textAlign = 'right';
        c.fillText(h.text, x + pCols[i] - 10, topY + 11);
      }
      x += pCols[i];
    });
    c.textAlign = 'left';
    return topY + 38;
  };

  pageState.cursorY = drawLedgerHeader(pageState.ctx, pageState.cursorY);

  if (entriesChronological.length === 0) {
    const emptyH = 56;
    ensureSpace(emptyH);
    const c = pageState.ctx;
    c.strokeStyle = '#cbd5e1';
    c.lineWidth = 1;
    c.strokeRect(MARGIN_X, pageState.cursorY, CONTENT_W, emptyH);
    c.font = `600 16px ${FONT_SANS}`;
    c.fillStyle = '#64748b';
    c.textAlign = 'center';
    c.fillText(
      isMr
        ? 'या सभासदाची अद्याप कोणतीही पासबुक नोंद नाही.'
        : 'No passbook transactions recorded yet.',
      MARGIN_X + CONTENT_W / 2,
      pageState.cursorY + 18
    );
    c.textAlign = 'left';
    pageState.cursorY += emptyH;
  } else {
    entriesChronological.forEach((entry, idx) => {
      const { txn } = entry;
      const titleText = getTxnLabelForPdf(txn.type, isMr);
      const divLine =
        entry.dividendReceived > 0
          ? `+₹${entry.dividendReceived.toLocaleString('en-IN')} ${
              isMr ? 'डिविडंट प्राप्त' : 'Dividend Received'
            }`
          : '';
      pageState.ctx.font = `500 14px ${FONT_SANS}`;
      const noteLines = txn.notes
        ? wrapCanvasText(pageState.ctx, txn.notes, pCols[2] - 20)
        : [];
      const textBlocksCount =
        1 + (divLine ? 1 : 0) + noteLines.length;
      const minNumColsHeight = 52;
      const rowH = Math.max(minNumColsHeight, textBlocksCount * 19 + 18);

      if (pageState.cursorY + rowH > MAX_Y) {
        pageState = startNewPage(true);
        pageState.cursorY = drawLedgerHeader(pageState.ctx, pageState.cursorY);
      }

      const c = pageState.ctx;
      const ry = pageState.cursorY;

      if (idx % 2 === 1) {
        c.fillStyle = '#fafafa';
        c.fillRect(MARGIN_X, ry, CONTENT_W, rowH);
      }
      c.strokeStyle = '#cbd5e1';
      c.lineWidth = 1;
      c.strokeRect(MARGIN_X, ry, CONTENT_W, rowH);

      // Vertical column dividers
      let vx = MARGIN_X;
      for (let i = 1; i < pCols.length; i++) {
        vx += pCols[i - 1];
        c.beginPath();
        c.moveTo(vx, ry);
        c.lineTo(vx, ry + rowH);
        c.stroke();
      }

      let x = MARGIN_X;
      // #
      c.font = `700 14.5px ${FONT_MONO}`;
      c.fillStyle = '#64748b';
      c.textAlign = 'center';
      c.fillText(String(idx + 1), x + pCols[0] / 2, ry + 11);
      c.textAlign = 'left';
      x += pCols[0];

      // Date + Mode
      c.font = `700 14.5px ${FONT_MONO}`;
      c.fillStyle = '#1e293b';
      c.fillText(txn.date, x + 10, ry + 10);
      c.font = `600 13px ${FONT_SANS}`;
      c.fillStyle = '#64748b';
      const modeStr = `${
        txn.paymentMode === 'cash' ? (isMr ? 'रोख' : 'Cash') : isMr ? 'बँक' : 'Bank'
      }${txn.type === 'share_deposit' && txn.monthKey ? ` · ${txn.monthKey}` : ''}`;
      c.fillText(modeStr, x + 10, ry + 30);
      x += pCols[1];

      // Particulars
      let py = ry + 9;
      c.font = `700 15px ${FONT_SANS}`;
      c.fillStyle = '#0f172a';
      c.fillText(titleText, x + 10, py);
      py += 20;

      if (divLine) {
        c.font = `700 14px ${FONT_SANS}`;
        c.fillStyle = '#047857';
        c.fillText(divLine, x + 10, py);
        py += 19;
      }

      if (noteLines.length > 0) {
        c.font = `500 13.5px ${FONT_SANS}`;
        c.fillStyle = '#475569';
        noteLines.forEach(ln => {
          c.fillText(ln, x + 10, py);
          py += 18;
        });
      }
      x += pCols[2];

      // Shares + Running Bal
      c.textAlign = 'right';
      if (entry.shareCredit > 0) {
        c.font = `800 15px ${FONT_MONO}`;
        c.fillStyle = '#047857';
        c.fillText(`+₹${entry.shareCredit.toLocaleString('en-IN')}`, x + pCols[3] - 10, ry + 9);
      } else {
        c.font = `500 15px ${FONT_MONO}`;
        c.fillStyle = '#cbd5e1';
        c.fillText('-', x + pCols[3] - 10, ry + 9);
      }
      c.font = `600 13px ${FONT_MONO}`;
      c.fillStyle = '#64748b';
      c.fillText(
        `${isMr ? 'शिल्लक:' : 'Bal:'} ₹${entry.runningShareBalance.toLocaleString('en-IN')}`,
        x + pCols[3] - 10,
        ry + 30
      );
      x += pCols[3];

      // Loan + Running Bal
      if (entry.loanDebit > 0) {
        c.font = `800 15px ${FONT_MONO}`;
        c.fillStyle = '#b45309';
        c.fillText(`+₹${entry.loanDebit.toLocaleString('en-IN')}`, x + pCols[4] - 10, ry + 9);
      } else if (entry.loanCredit > 0 || entry.loanInterest > 0) {
        c.font = `800 14.5px ${FONT_MONO}`;
        c.fillStyle = '#047857';
        const line1 =
          entry.loanCredit > 0
            ? `-₹${entry.loanCredit.toLocaleString('en-IN')}`
            : `+${isMr ? 'व्याज' : 'Int'} ₹${entry.loanInterest.toLocaleString('en-IN')}`;
        c.fillText(line1, x + pCols[4] - 10, ry + 9);
      } else {
        c.font = `500 15px ${FONT_MONO}`;
        c.fillStyle = '#cbd5e1';
        c.fillText('-', x + pCols[4] - 10, ry + 9);
      }
      c.font = `600 13px ${FONT_MONO}`;
      c.fillStyle = '#64748b';
      const loanSub =
        entry.loanCredit > 0 && entry.loanInterest > 0
          ? `+${isMr ? 'व्या' : 'Int'} ₹${entry.loanInterest.toLocaleString('en-IN')} | ₹${entry.runningLoanBalance.toLocaleString('en-IN')}`
          : `${isMr ? 'बाकी:' : 'Bal:'} ₹${entry.runningLoanBalance.toLocaleString('en-IN')}`;
      c.fillText(loanSub, x + pCols[4] - 10, ry + 30);
      x += pCols[4];

      // FD + Running Bal
      if (entry.fdDeposit > 0) {
        c.font = `800 15px ${FONT_MONO}`;
        c.fillStyle = '#002a54';
        c.fillText(`+₹${entry.fdDeposit.toLocaleString('en-IN')}`, x + pCols[5] - 10, ry + 9);
      } else if (entry.fdWithdrawal > 0) {
        c.font = `800 15px ${FONT_MONO}`;
        c.fillStyle = '#334155';
        c.fillText(`-₹${entry.fdWithdrawal.toLocaleString('en-IN')}`, x + pCols[5] - 10, ry + 9);
      } else {
        c.font = `500 15px ${FONT_MONO}`;
        c.fillStyle = '#cbd5e1';
        c.fillText('-', x + pCols[5] - 10, ry + 9);
      }
      c.font = `600 13px ${FONT_MONO}`;
      c.fillStyle = '#64748b';
      c.fillText(
        `${isMr ? 'शिल्लक:' : 'Bal:'} ₹${entry.runningFdBalance.toLocaleString('en-IN')}`,
        x + pCols[5] - 10,
        ry + 30
      );
      c.textAlign = 'left';

      pageState.cursorY += rowH;
    });
  }

  // Closing Balance Row + Signatures
  ensureSpace(115);
  {
    const c = pageState.ctx;
    const fy = pageState.cursorY;
    const footerRowH = 42;
    c.fillStyle = '#f1f5f9';
    c.fillRect(MARGIN_X, fy, CONTENT_W, footerRowH);
    c.strokeStyle = '#64748b';
    c.lineWidth = 1.4;
    c.strokeRect(MARGIN_X, fy, CONTENT_W, footerRowH);

    c.font = `800 15.5px ${FONT_SANS}`;
    c.fillStyle = '#0f172a';
    c.fillText(
      isMr ? 'सद्यस्थिती अंतिम शिल्लक (पासबुक क्लोजिंग)' : 'Current Closing Balances',
      MARGIN_X + 14,
      fy + 12
    );

    const xShareEnd = MARGIN_X + pCols[0] + pCols[1] + pCols[2] + pCols[3];
    const xLoanEnd = xShareEnd + pCols[4];
    const xFdEnd = xLoanEnd + pCols[5];

    c.textAlign = 'right';
    c.font = `800 16px ${FONT_MONO}`;
    c.fillStyle = '#047857';
    c.fillText(`₹${summary.totalSharesDeposited.toLocaleString('en-IN')}`, xShareEnd - 10, fy + 12);

    c.fillStyle = '#b45309';
    c.fillText(`₹${summary.activeLoanPrincipal.toLocaleString('en-IN')}`, xLoanEnd - 10, fy + 12);

    c.fillStyle = '#002a54';
    c.fillText(`₹${summary.activeFdPrincipal.toLocaleString('en-IN')}`, xFdEnd - 10, fy + 12);
    c.textAlign = 'left';

    pageState.cursorY += footerRowH + 38;

    // Signatures
    c.font = `700 15px ${FONT_SANS}`;
    c.fillStyle = '#475569';
    c.fillText(isMr ? 'सभासद स्वाक्षरी' : 'Member Signature', MARGIN_X + 12, pageState.cursorY);
    c.textAlign = 'right';
    c.fillText(
      isMr ? 'अध्यक्ष / सचिव स्वाक्षरी (स्वामी विवेकानंद बचत गट)' : 'President / Secretary Signature',
      A4_PX_W - MARGIN_X - 12,
      pageState.cursorY
    );
    c.textAlign = 'left';
  }

  // Stamp footers on every page of this member
  pages.forEach((p, idx) => {
    drawPageFooter(p.ctx, idx + 1, pages.length);
  });

  return pages.map(p => p.canvas);
}

export function buildSingleMemberPassbookPdf(
  member: BachatGatMember,
  state: BachatGatState,
  selectedMonth: string,
  lang: 'mr' | 'en' = 'mr'
): jsPDF {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true
  });
  const passbook = buildMemberDigitalPassbook(member, state, selectedMonth);
  const canvases = renderMemberPassbookCanvases(passbook, state, selectedMonth, lang);
  canvases.forEach((canvas, idx) => {
    if (idx > 0) pdf.addPage();
    const imgData = canvas.toDataURL('image/jpeg', 0.9);
    pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  });
  return pdf;
}

export async function buildCombinedMembersPassbookPdf(
  members: BachatGatMember[],
  state: BachatGatState,
  selectedMonth: string,
  lang: 'mr' | 'en' = 'mr',
  onProgress?: (current: number, total: number, member: BachatGatMember) => void,
  shouldCancel?: () => boolean
): Promise<jsPDF | null> {
  if (members.length === 0) return null;

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true
  });

  let isFirstPageOverall = true;
  for (let i = 0; i < members.length; i++) {
    if (shouldCancel?.()) return null;
    const member = members[i];
    onProgress?.(i + 1, members.length, member);

    const passbook = buildMemberDigitalPassbook(member, state, selectedMonth);
    const canvases = renderMemberPassbookCanvases(passbook, state, selectedMonth, lang);

    for (const canvas of canvases) {
      if (!isFirstPageOverall) pdf.addPage();
      const imgData = canvas.toDataURL('image/jpeg', 0.88);
      pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      isFirstPageOverall = false;
    }

    await yieldUi();
  }

  return pdf;
}

export async function renderAllMembersPassbookPageDataUrls(
  members: BachatGatMember[],
  state: BachatGatState,
  selectedMonth: string,
  lang: 'mr' | 'en' = 'mr',
  onProgress?: (current: number, total: number, member: BachatGatMember) => void,
  shouldCancel?: () => boolean
): Promise<string[] | null> {
  if (members.length === 0) return [];
  const dataUrls: string[] = [];

  for (let i = 0; i < members.length; i++) {
    if (shouldCancel?.()) return null;
    const member = members[i];
    onProgress?.(i + 1, members.length, member);

    const passbook = buildMemberDigitalPassbook(member, state, selectedMonth);
    const canvases = renderMemberPassbookCanvases(passbook, state, selectedMonth, lang);
    for (const canvas of canvases) {
      dataUrls.push(canvas.toDataURL('image/jpeg', 0.88));
    }
    await yieldUi();
  }

  return dataUrls;
}

export async function buildIndividualMembersPassbookZip(
  members: BachatGatMember[],
  state: BachatGatState,
  selectedMonth: string,
  lang: 'mr' | 'en' = 'mr',
  onProgress?: (current: number, total: number, member: BachatGatMember) => void,
  shouldCancel?: () => boolean
): Promise<{ blob: Blob; count: number } | null> {
  if (members.length === 0) return null;

  const entries: ZipFileEntry[] = [];
  for (let i = 0; i < members.length; i++) {
    if (shouldCancel?.()) return null;
    const member = members[i];
    onProgress?.(i + 1, members.length, member);

    const pdf = buildSingleMemberPassbookPdf(member, state, selectedMonth, lang);
    const ab = pdf.output('arraybuffer');
    const noPad = String(member.memberNo).padStart(2, '0');
    const fileName = `${noPad}_${sanitizePdfFilenamePart(member.accountNumber)}_${sanitizePdfFilenamePart(member.name)}.pdf`;
    entries.push({
      name: fileName,
      data: new Uint8Array(ab)
    });

    await yieldUi();
  }

  return {
    blob: buildZipBlob(entries),
    count: entries.length
  };
}
