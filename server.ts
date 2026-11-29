import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = "gemini-4-hydrogen";

const CANONICAL_TYPES = [
  "AEPS Withdrawal",
  "Cash Withdrawal",
  "Cash Deposit",
  "Money Transfer",
  "Fund Transfer",
  "Balance Enquiry",
  "Mini Statement",
  "Card Withdrawal",
  "BBPS / Bill Payment",
  "UPI / Aadhaar Pay",
  "eKYC / Account Service",
  "Other",
] as const;

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    const err = new Error(
      "GEMINI_API_KEY is not configured. Please set it in Settings > Secrets."
    );
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isRetryable =
        msg.includes("429") ||
        msg.includes("503") ||
        msg.includes("UNAVAILABLE") ||
        msg.includes("RESOURCE_EXHAUSTED") ||
        msg.includes("ECONNRESET");

      if (!isRetryable || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const anyErr = err as { statusCode?: number; status?: number; message?: string };
  const msg = anyErr?.message || "Gemini API request failed";
  if (anyErr?.statusCode) {
    return { status: anyErr.statusCode, message: msg };
  }
  if (msg.includes("API_KEY_INVALID") || msg.includes("400")) {
    return {
      status: 400,
      message: "API key invalid or bad request. Please verify GEMINI_API_KEY in Settings > Secrets.",
    };
  }
  if (msg.includes("PERMISSION_DENIED") || msg.includes("403")) {
    return {
      status: 403,
      message: "Permission denied by Gemini API. Please check your key in Settings > Secrets.",
    };
  }
  if (msg.includes("RESOURCE_EXHAUSTED") || msg.includes("429")) {
    return {
      status: 429,
      message:
        "API rate limit or quota reached (429). Please retry in a few seconds, or use Settings > Secrets to select a billing-enabled API key.",
    };
  }
  return { status: 500, message: msg };
}

interface CategorizeInputRow {
  id: string;
  srNo: number;
  rawType: string;
  customerName: string;
  fromAccount: string;
  toAccount: string;
  amount: number;
  customerCharge?: number;
  status: string;
  reversalStatus?: string;
  settlementAccount?: string;
  koHolding?: number;
  remarks?: string;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, model: GEMINI_MODEL });
  });

  // 1. AI Categorization endpoint for extracted kiosk transactions
  app.post("/api/kiosk/categorize", async (req, res) => {
    try {
      const { transactions, rawPdfSnippet, fileName } = req.body as {
        transactions?: CategorizeInputRow[];
        rawPdfSnippet?: string;
        fileName?: string;
      };

      if (!Array.isArray(transactions) || transactions.length === 0) {
        res.status(400).json({ error: "No transactions provided for categorization." });
        return;
      }

      const ai = createGeminiClient();

      // Compute KO holding delta from previous row as an extra signal for varied formats
      const compactRows = transactions.map((row, idx) => {
        const prevHolding = idx > 0 ? transactions[idx - 1].koHolding : undefined;
        const holdingDelta =
          typeof row.koHolding === "number" && typeof prevHolding === "number"
            ? row.koHolding - prevHolding
            : null;
        return {
          id: row.id,
          srNo: row.srNo,
          rawType: row.rawType,
          customerName: row.customerName,
          fromAccount: row.fromAccount,
          toAccount: row.toAccount,
          amount: row.amount,
          status: row.status,
          settlementAccount: row.settlementAccount || "",
          holdingDelta,
          remarks: row.remarks || "",
        };
      });

      const systemInstruction = `You are a financial transaction classification engine for Indian SBI Kiosk Banking / CSP / BC (Business Correspondent) reports.
Your job is to inspect extracted PDF transaction rows (even when column labels, abbreviations, or PDF formats vary slightly across bank portals) and accurately determine the canonical 'typeOfTransaction' for every single row.

Allowed canonical 'detectedType' values:
${CANONICAL_TYPES.map((t) => `- "${t}"`).join("\n")}

Classification rules:
1. "AEPS Withdrawal": Aadhaar Enabled Payment System cash withdrawal (e.g., AEPS, AEPS WDL, AEPS CW, ONUS/OFFUS AEPS, Biometric Withdrawal, Cash Out via Aadhaar). Note: in BC Kiosk reports, successful withdrawals typically decrease KO holding / credit BC account.
2. "Cash Withdrawal": Non-AEPS cash withdrawal / CSP cash payout / DBT / pension cash payout / RuPay micro-ATM payout if not specifically Card/AEPS.
3. "Card Withdrawal": Debit/ATM/RuPay Card withdrawal (e.g., CARD WDL, MATM, POS Cash).
4. "Cash Deposit": Cash deposit into a customer's account, RD/FD/Loan deposit, or Aadhaar Pay cash collection (e.g., CDEP, CASH DEP, DEPOSIT, SHG Deposit, AEPS Deposit).
5. "Money Transfer": Walk-in cash remittance / Domestic Money Transfer (DMT / Cash Transfer / Fund remittance where customer gives cash to send to another account).
6. "Fund Transfer": Account-to-account or IMPS/NEFT/RTGS/UPI transfer where specifically labeled Fund Transfer / FT / IMPS / NEFT / RTGS.
7. "Balance Enquiry": Balance check / inquiry (no cash movement, amount usually 0).
8. "Mini Statement": Mini statement / passbook statement check (no cash movement, amount usually 0).
9. "BBPS / Bill Payment": Utility bills, electricity/water/gas/DTH/mobile recharge via BBPS or Kiosk.
10. "UPI / Aadhaar Pay": Merchant UPI or Aadhaar Pay receipt.
11. "eKYC / Account Service": eKYC, PIN generation, Aadhaar seeding, mobile update, cheque service.
12. "Other": Only if completely unrecognizable.

For each input row ID, output:
- id: exact matching id string
- detectedType: one of the canonical values above
- confidence: "high", "medium", or "low"
- reasonMr: short Marathi explanation (max 10 words) describing why this category was chosen (e.g., "AEPS बायोमेट्रिक रोख वाटप व्यवहार", "रोख रक्कम बँक खात्यात जमा").`;

      const prompt = `File name: ${fileName || "kiosk_report.pdf"}
${rawPdfSnippet ? `PDF Header/Context Snippet:\n${rawPdfSnippet.slice(0, 2500)}\n\n` : ""}Classify ALL ${compactRows.length} transactions below. Return one entry per input transaction id:
${JSON.stringify(compactRows)}`;

      const response = await callWithRetry(() =>
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: prompt,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                categories: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      detectedType: { type: Type.STRING },
                      confidence: { type: Type.STRING },
                      reasonMr: { type: Type.STRING },
                    },
                    required: ["id", "detectedType", "confidence", "reasonMr"],
                  },
                },
              },
              required: ["categories"],
            },
          },
        })
      );

      const rawJson = (response.text ?? "{}").trim();
      const parsed = JSON.parse(rawJson) as {
        categories?: Array<{
          id: string;
          detectedType: string;
          confidence: string;
          reasonMr: string;
        }>;
      };

      res.json({
        categories: Array.isArray(parsed.categories) ? parsed.categories : [],
        model: GEMINI_MODEL,
      });
    } catch (err: unknown) {
      console.error("Gemini categorize error:", err);
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 2. Full AI PDF Extraction + Categorization fallback for varied / non-standard PDF layouts
  app.post("/api/kiosk/extract-pdf", async (req, res) => {
    try {
      const { pdfBase64, rawText, fileName, fallbackDate, fallbackKoId } = req.body as {
        pdfBase64?: string;
        rawText?: string;
        fileName?: string;
        fallbackDate?: string;
        fallbackKoId?: string;
      };

      if (!pdfBase64 && (!rawText || !rawText.trim())) {
        res.status(400).json({ error: "No PDF binary or extracted text provided." });
        return;
      }

      const ai = createGeminiClient();

      const systemInstruction = `You are a precision bank kiosk PDF extractor and transaction categorizer for Indian CSP / SBI Kiosk Transaction Reports (even when table borders, column names, order, or formatting vary).
Extract EVERY transaction row faithfully without inventing rows or masking account digits.

CRITICAL RULES:
1. Preserve exact numbers: amounts, charges, reference numbers (RRN), journal numbers, KO holding, and account numbers (never mask or replace digits with extra asterisks beyond what is literally printed in the PDF).
2. Dates: normalize 'dateTime' cleanly (prefer 'DD-MM-YYYY HH:MM:SS AM/PM' or preserve printed date+time) and extract primary 'reportDate' in 'DD-MM-YYYY'.
3. Status: normalize 'status' strictly to "Success", "Failure", or "Pending".
4. Automatically categorize 'typeOfTransaction' for each row using the printed type/narration/particulars/mode/cash-flow context into one of these canonical categories:
${CANONICAL_TYPES.map((t) => `   - "${t}"`).join("\n")}
5. Keep the exact printed type text in 'rawTypeOfTransaction'.
6. Provide 'aiCategoryConfidence' ("high" | "medium" | "low") and short Marathi 'aiCategoryReasonMr' explaining the detected category.`;

      const instructionText = `Extract metadata (koId, reportDate) and ALL transaction rows from this kiosk banking PDF report.
File name: ${fileName || "kiosk_report.pdf"}
Fallback Date (use only if date not printed in report): ${fallbackDate || "10-11-2026"}
Fallback KO ID (use only if not printed in report): ${fallbackKoId || "1A69B773"}
${rawText ? `\nSupplemental extracted text:\n${rawText.slice(0, 20000)}` : ""}`;

      const parts: Array<
        { inlineData: { mimeType: string; data: string } } | { text: string }
      > = [];

      if (pdfBase64) {
        parts.push({
          inlineData: {
            mimeType: "application/pdf",
            data: pdfBase64,
          },
        });
      }
      parts.push({ text: instructionText });

      const response = await callWithRetry(() =>
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: { parts },
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                koId: { type: Type.STRING },
                reportDate: { type: Type.STRING },
                transactions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      srNo: { type: Type.INTEGER },
                      dateTime: { type: Type.STRING },
                      referenceNumber: { type: Type.STRING },
                      typeOfTransaction: { type: Type.STRING },
                      rawTypeOfTransaction: { type: Type.STRING },
                      customerName: { type: Type.STRING },
                      fromAccount: { type: Type.STRING },
                      toAccount: { type: Type.STRING },
                      amount: { type: Type.NUMBER },
                      customerCharge: { type: Type.NUMBER },
                      journalNumber: { type: Type.STRING },
                      status: { type: Type.STRING },
                      reversalStatus: { type: Type.STRING },
                      settlementAccount: { type: Type.STRING },
                      koHolding: { type: Type.NUMBER },
                      cspId: { type: Type.STRING },
                      aiCategoryConfidence: { type: Type.STRING },
                      aiCategoryReasonMr: { type: Type.STRING },
                    },
                    required: [
                      "srNo",
                      "dateTime",
                      "typeOfTransaction",
                      "amount",
                      "status",
                    ],
                  },
                },
              },
              required: ["transactions"],
            },
          },
        })
      );

      const rawJson = (response.text ?? "{}").trim();
      const parsed = JSON.parse(rawJson);

      res.json({
        koId: parsed.koId || fallbackKoId || "1A69B773",
        reportDate: parsed.reportDate || fallbackDate || "10-11-2026",
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
        model: GEMINI_MODEL,
      });
    } catch (err: unknown) {
      console.error("Gemini extract-pdf error:", err);
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. Live AI Research Lookup for Indian Stocks, Mutual Funds, and ETFs
  interface LiveMarketSnapshot {
    entityType: "mutual_fund" | "etf" | "stock";
    name: string;
    symbolOrCode: string;
    amcOrSector: string;
    subCategory: string;
    assetClass: "equity" | "debt" | "others";
    currentPriceOrNav: number;
    priceLabel: string;
    marketCapOrAum: string;
    returns: {
      y1: string;
      y3: string;
      y5: string;
      y1Num: number;
      y3Num: number;
      y5Num: number;
    };
    riskometer: "Low" | "Moderate" | "Moderately High" | "High" | "Very High";
    keyMetrics: Array<{ label: string; value: string }>;
    summary: string;
    asOfNote: string;
    sources: Array<{ title: string; url: string }>;
    rawContextJson: string;
  }

  function parseDmyDate(dmy: string): number {
    const parts = dmy.split("-");
    if (parts.length !== 3) return 0;
    const [dd, mm, yyyy] = parts.map(Number);
    return new Date(yyyy, (mm || 1) - 1, dd || 1).getTime();
  }

  function formatPct(val: number | null, isCagr: boolean): string {
    if (val === null || !Number.isFinite(val)) return "-";
    const sign = val >= 0 ? "+" : "";
    return `${sign}${val.toFixed(2)}%${isCagr ? " CAGR" : ""}`;
  }

  const RESEARCH_CACHE_TTL_MS = 15 * 60 * 1000;
  const researchResponseCache = new Map<
    string,
    { expiresAt: number; payload: Record<string, unknown> }
  >();

  async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        promise,
        new Promise<T>((_, reject) => {
          timer = setTimeout(() => {
            const err = new Error(`${label} timed out after ${ms}ms`);
            (err as Error & { statusCode?: number }).statusCode = 504;
            reject(err);
          }, ms);
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function fetchAmfiSnapshot(
    cleanQuery: string,
    isEn: boolean
  ): Promise<LiveMarketSnapshot | null> {
    try {
      const searchUrl = `https://api.mfapi.in/mf/search?q=${encodeURIComponent(cleanQuery)}`;
      const sResp = await fetch(searchUrl, { signal: AbortSignal.timeout(2500) });
      if (!sResp.ok) return null;
      const matches = (await sResp.json()) as Array<{
        schemeCode: number;
        schemeName: string;
      }>;
      if (!Array.isArray(matches) || matches.length === 0) return null;

      // Prefer Growth plans (Regular Growth or Direct Growth) over IDCW/Dividend
      const preferred =
        matches.find(
          (m) =>
            /regular/i.test(m.schemeName) &&
            /growth/i.test(m.schemeName) &&
            !/idcw|dividend/i.test(m.schemeName)
        ) ||
        matches.find(
          (m) =>
            /growth/i.test(m.schemeName) && !/idcw|dividend/i.test(m.schemeName)
        ) ||
        matches[0];

      const detailResp = await fetch(
        `https://api.mfapi.in/mf/${preferred.schemeCode}`,
        { signal: AbortSignal.timeout(2800) }
      );
      if (!detailResp.ok) return null;
      const detail = (await detailResp.json()) as {
        meta?: {
          fund_house?: string;
          scheme_type?: string;
          scheme_category?: string;
          scheme_code?: number;
          scheme_name?: string;
          isin_growth?: string | null;
        };
        data?: Array<{ date: string; nav: string }>;
      };

      const series = Array.isArray(detail.data) ? detail.data : [];
      if (series.length === 0) return null;

      const latest = series[0];
      const latestNav = parseFloat(latest.nav);
      if (!Number.isFinite(latestNav) || latestNav <= 0) return null;
      const latestMs = parseDmyDate(latest.date);

      const findCagr = (years: number): number | null => {
        const targetMs = latestMs - years * 365.25 * 86400 * 1000;
        let closest: { date: string; nav: string } | null = null;
        let bestDiff = Infinity;
        for (const pt of series) {
          const ms = parseDmyDate(pt.date);
          const diff = Math.abs(ms - targetMs);
          if (diff < bestDiff) {
            bestDiff = diff;
            closest = pt;
          }
        }
        if (!closest || bestDiff > 45 * 86400 * 1000) return null;
        const oldNav = parseFloat(closest.nav);
        if (!Number.isFinite(oldNav) || oldNav <= 0) return null;
        if (years === 1) return ((latestNav / oldNav) - 1) * 100;
        return (Math.pow(latestNav / oldNav, 1 / years) - 1) * 100;
      };

      const y1 = findCagr(1);
      const y3 = findCagr(3);
      const y5 = findCagr(5);

      const cat = detail.meta?.scheme_category || "Mutual Fund Scheme";
      const schemeName = detail.meta?.scheme_name || preferred.schemeName;
      const isEtf = /\betf\b/i.test(schemeName) || /\betf\b/i.test(cat);
      const isDebt = /debt|liquid|gilt|bond|money market|corporate|overnight|short duration/i.test(
        cat
      );
      const isOthers = /hybrid|gold|silver|multi asset|balanced|arbitrage|equity savings/i.test(
        cat
      );
      const assetClass: "equity" | "debt" | "others" = isDebt
        ? "debt"
        : isOthers
          ? "others"
          : "equity";

      const riskometer: LiveMarketSnapshot["riskometer"] =
        assetClass === "debt"
          ? "Moderate"
          : assetClass === "others"
            ? "High"
            : "Very High";

      const nav52Slice = series.slice(0, Math.min(260, series.length));
      const navNums = nav52Slice
        .map((p) => parseFloat(p.nav))
        .filter((n) => Number.isFinite(n) && n > 0);
      const high52 = navNums.length ? Math.max(...navNums) : latestNav;
      const low52 = navNums.length ? Math.min(...navNums) : latestNav;

      const summary = isEn
        ? `${schemeName} is an ${detail.meta?.scheme_type || "open-ended"} mutual fund scheme managed by ${detail.meta?.fund_house || "the AMC"} under the ${cat} category. As per latest AMFI records dated ${latest.date}, its NAV stands at ₹${latestNav.toFixed(2)}.`
        : `${schemeName} ही ${detail.meta?.fund_house || "AMC"} द्वारे व्यवस्थापित ${cat} श्रेणीतील म्युच्युअल फंड योजना आहे. AMFI च्या ${latest.date} रोजीच्या ताज्या नोंदीनुसार या फंडाचे NAV ₹${latestNav.toFixed(2)} आहे.`;

      return {
        entityType: isEtf ? "etf" : "mutual_fund",
        name: schemeName,
        symbolOrCode: `AMFI: ${detail.meta?.scheme_code || preferred.schemeCode}`,
        amcOrSector: detail.meta?.fund_house || "Mutual Fund AMC",
        subCategory: cat,
        assetClass,
        currentPriceOrNav: Number(latestNav.toFixed(2)),
        priceLabel: `NAV ₹${latestNav.toFixed(2)} (${latest.date})`,
        marketCapOrAum: isEn ? "AMFI Registered Scheme" : "AMFI नोंदणीकृत योजना",
        returns: {
          y1: formatPct(y1, false),
          y3: formatPct(y3, true),
          y5: formatPct(y5, true),
          y1Num: y1 !== null ? Number(y1.toFixed(2)) : 0,
          y3Num: y3 !== null ? Number(y3.toFixed(2)) : 0,
          y5Num: y5 !== null ? Number(y5.toFixed(2)) : 0,
        },
        riskometer,
        keyMetrics: [
          { label: isEn ? "AMFI Scheme Code" : "AMFI स्कीम कोड", value: String(detail.meta?.scheme_code || preferred.schemeCode) },
          { label: isEn ? "Latest NAV Date" : "ताजी NAV तारीख", value: latest.date },
          { label: isEn ? "52-Week High NAV" : "५२ आठवडे उच्चांकी NAV", value: `₹${high52.toFixed(2)}` },
          { label: isEn ? "52-Week Low NAV" : "५२ आठवडे नीचांकी NAV", value: `₹${low52.toFixed(2)}` },
          { label: isEn ? "ISIN (Growth)" : "ISIN कोड", value: detail.meta?.isin_growth || "-" },
          { label: isEn ? "Scheme Type" : "योजनेचा प्रकार", value: detail.meta?.scheme_type || "Open Ended" },
        ],
        summary,
        asOfNote: isEn
          ? `Live AMFI NAV data as of ${latest.date}. Mutual fund investments are subject to market risks.`
          : `${latest.date} रोजीचा थेट AMFI NAV डेटा. म्युच्युअल फंड गुंतवणूक बाजार जोखमीच्या अधीन असते.`,
        sources: [
          {
            title: `AMFI Live NAV (${preferred.schemeCode})`,
            url: `https://api.mfapi.in/mf/${preferred.schemeCode}`,
          },
          {
            title: "Value Research Fund Search",
            url: `https://www.valueresearchonline.com/search/?query=${encodeURIComponent(cleanQuery)}`,
          },
        ],
        rawContextJson: JSON.stringify({
          source: "AMFI Live API",
          schemeCode: preferred.schemeCode,
          schemeName,
          fundHouse: detail.meta?.fund_house,
          category: cat,
          latestNav,
          latestDate: latest.date,
          y1ReturnPct: y1 !== null ? Number(y1.toFixed(2)) : null,
          y3CagrPct: y3 !== null ? Number(y3.toFixed(2)) : null,
          y5CagrPct: y5 !== null ? Number(y5.toFixed(2)) : null,
          high52,
          low52,
        }),
      };
    } catch {
      return null;
    }
  }

  async function fetchYahooIndiaSnapshot(
    cleanQuery: string,
    isEn: boolean
  ): Promise<LiveMarketSnapshot | null> {
    try {
      const sUrl = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(cleanQuery)}&quotesCount=8&newsCount=0`;
      const sResp = await fetch(sUrl, {
        headers: { "User-Agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(2500),
      });
      if (!sResp.ok) return null;
      const sData = (await sResp.json()) as {
        quotes?: Array<{
          symbol?: string;
          shortname?: string;
          longname?: string;
          exchange?: string;
          exchDisp?: string;
          quoteType?: string;
          sectorDisp?: string;
          industryDisp?: string;
        }>;
      };

      const quotes = Array.isArray(sData.quotes) ? sData.quotes : [];
      if (quotes.length === 0) return null;

      // Prefer Indian NSE (.NS) or BSE (.BO) equities/ETFs
      const best =
        quotes.find(
          (q) =>
            q.symbol &&
            (q.symbol.endsWith(".NS") || q.symbol.endsWith(".BO")) &&
            (q.quoteType === "EQUITY" || q.quoteType === "ETF")
        ) ||
        quotes.find((q) => q.quoteType === "EQUITY" || q.quoteType === "ETF") ||
        quotes[0];

      if (!best?.symbol) return null;

      const chartUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(best.symbol)}?range=5y&interval=1mo`;
      const cResp = await fetch(chartUrl, {
        headers: { "User-Agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(2500),
      });
      if (!cResp.ok) return null;
      const cData = (await cResp.json()) as {
        chart?: {
          result?: Array<{
            meta?: {
              currency?: string;
              symbol?: string;
              fullExchangeName?: string;
              instrumentType?: string;
              regularMarketPrice?: number;
              regularMarketChangePercent?: number;
              fiftyTwoWeekHigh?: number;
              fiftyTwoWeekLow?: number;
              regularMarketDayHigh?: number;
              regularMarketDayLow?: number;
              regularMarketVolume?: number;
              longName?: string;
              shortName?: string;
            };
            timestamp?: number[];
            indicators?: {
              quote?: Array<{ close?: Array<number | null> }>;
            };
          }>;
        };
      };

      const res0 = cData.chart?.result?.[0];
      const meta = res0?.meta;
      if (!meta || !meta.regularMarketPrice) return null;

      const cmp = meta.regularMarketPrice;
      const currencySymbol = meta.currency === "INR" ? "₹" : `${meta.currency || ""} `;
      const closes = (res0.indicators?.quote?.[0]?.close || []).filter(
        (v): v is number => typeof v === "number" && Number.isFinite(v) && v > 0
      );

      const calcMonthsCagr = (months: number, isCagr: boolean): number | null => {
        if (closes.length <= months) return null;
        const oldPrice = closes[closes.length - 1 - months];
        if (!oldPrice || oldPrice <= 0) return null;
        if (!isCagr) return ((cmp / oldPrice) - 1) * 100;
        return (Math.pow(cmp / oldPrice, 12 / months) - 1) * 100;
      };

      const y1 = calcMonthsCagr(12, false);
      const y3 = calcMonthsCagr(36, true);
      const y5 = calcMonthsCagr(60, true);

      const isEtf =
        meta.instrumentType === "ETF" ||
        best.quoteType === "ETF" ||
        /bees|etf/i.test(best.symbol) ||
        /etf/i.test(meta.longName || "");

      const displayName = meta.longName || best.longname || best.shortname || best.symbol;
      const cleanSymbol = best.symbol.replace(/\.(NS|BO)$/i, "");
      const exchangeLabel = meta.fullExchangeName || best.exchDisp || "NSE";
      const sector = best.sectorDisp || best.industryDisp || (isEtf ? "Exchange Traded Fund" : exchangeLabel);
      const dayPct =
        typeof meta.regularMarketChangePercent === "number"
          ? `${meta.regularMarketChangePercent >= 0 ? "+" : ""}${meta.regularMarketChangePercent.toFixed(2)}%`
          : "-";

      const summary = isEn
        ? `${displayName} (${cleanSymbol}) is listed on ${exchangeLabel}${best.sectorDisp ? ` in the ${best.sectorDisp} sector` : ""}. Its live market price is ${currencySymbol}${cmp.toFixed(2)} with a 52-week trading range of ${currencySymbol}${(meta.fiftyTwoWeekLow || cmp).toFixed(2)} – ${currencySymbol}${(meta.fiftyTwoWeekHigh || cmp).toFixed(2)}.`
        : `${displayName} (${cleanSymbol}) ही ${exchangeLabel} वर नोंदणीकृत ${isEtf ? "ETF योजना" : "कंपनी"} आहे${best.industryDisp ? ` (${best.industryDisp})` : ""}. सध्याचा बाजारभाव ${currencySymbol}${cmp.toFixed(2)} असून ५२ आठवड्यांचा नीचांक ${currencySymbol}${(meta.fiftyTwoWeekLow || cmp).toFixed(2)} व उच्चांक ${currencySymbol}${(meta.fiftyTwoWeekHigh || cmp).toFixed(2)} आहे.`;

      return {
        entityType: isEtf ? "etf" : "stock",
        name: displayName,
        symbolOrCode: best.symbol,
        amcOrSector: best.industryDisp || sector,
        subCategory: best.sectorDisp || (isEtf ? "Index / Market ETF" : exchangeLabel),
        assetClass: "equity",
        currentPriceOrNav: Number(cmp.toFixed(2)),
        priceLabel: `CMP ${currencySymbol}${cmp.toFixed(2)} (${dayPct})`,
        marketCapOrAum: `${exchangeLabel} Listed`,
        returns: {
          y1: formatPct(y1, false),
          y3: formatPct(y3, true),
          y5: formatPct(y5, true),
          y1Num: y1 !== null ? Number(y1.toFixed(2)) : 0,
          y3Num: y3 !== null ? Number(y3.toFixed(2)) : 0,
          y5Num: y5 !== null ? Number(y5.toFixed(2)) : 0,
        },
        riskometer: "Very High",
        keyMetrics: [
          { label: isEn ? "Exchange / Ticker" : "एक्सचेंज / सिम्बॉल", value: `${exchangeLabel} (${cleanSymbol})` },
          { label: isEn ? "Day Change" : "आजचा बदल", value: dayPct },
          { label: isEn ? "52-Week High" : "५२ आठवडे उच्चांक", value: meta.fiftyTwoWeekHigh ? `${currencySymbol}${meta.fiftyTwoWeekHigh.toFixed(2)}` : "-" },
          { label: isEn ? "52-Week Low" : "५२ आठवडे नीचांक", value: meta.fiftyTwoWeekLow ? `${currencySymbol}${meta.fiftyTwoWeekLow.toFixed(2)}` : "-" },
          { label: isEn ? "Day High / Low" : "आजचा उच्च / नीच", value: meta.regularMarketDayHigh && meta.regularMarketDayLow ? `${currencySymbol}${meta.regularMarketDayHigh.toFixed(2)} / ${currencySymbol}${meta.regularMarketDayLow.toFixed(2)}` : "-" },
          { label: isEn ? "Trading Volume" : "ट्रेडिंग व्हॉल्यूम", value: meta.regularMarketVolume ? meta.regularMarketVolume.toLocaleString("en-IN") : "-" },
        ],
        summary,
        asOfNote: isEn
          ? `Live market quote fetched from ${exchangeLabel}. Equity & ETF investments are subject to market risks.`
          : `${exchangeLabel} वरून घेतलेला ताजा बाजारभाव. शेअर्स/ETF गुंतवणूक बाजार जोखमीच्या अधीन असते.`,
        sources: [
          {
            title: `Yahoo Finance (${best.symbol})`,
            url: `https://finance.yahoo.com/quote/${encodeURIComponent(best.symbol)}`,
          },
          {
            title: `Screener.in (${cleanSymbol})`,
            url: `https://www.screener.in/company/${encodeURIComponent(cleanSymbol)}/`,
          },
          {
            title: `NSE India (${cleanSymbol})`,
            url: `https://www.nseindia.com/get-quotes/equity?symbol=${encodeURIComponent(cleanSymbol)}`,
          },
        ],
        rawContextJson: JSON.stringify({
          source: "Yahoo Finance India Live",
          symbol: best.symbol,
          name: displayName,
          exchange: exchangeLabel,
          sector: best.sectorDisp,
          industry: best.industryDisp,
          cmp,
          dayChangePct: meta.regularMarketChangePercent,
          high52: meta.fiftyTwoWeekHigh,
          low52: meta.fiftyTwoWeekLow,
          volume: meta.regularMarketVolume,
          y1ReturnPct: y1 !== null ? Number(y1.toFixed(2)) : null,
          y3CagrPct: y3 !== null ? Number(y3.toFixed(2)) : null,
          y5CagrPct: y5 !== null ? Number(y5.toFixed(2)) : null,
        }),
      };
    } catch {
      return null;
    }
  }

  async function fetchLiveMarketSnapshot(
    cleanQuery: string,
    isEn: boolean
  ): Promise<LiveMarketSnapshot | null> {
    const looksLikeEtf = /\b(etf|bees|niftybees|bankbees|goldbees|juniorbees|liquidbees|silverbees)\b/i.test(
      cleanQuery
    );
    const looksLikeFund = /\b(fund|mutual|cap|elss|flexi|contra|focused|liquid|gilt|hybrid|balanced|tax|direct|regular|growth|sip|amc|parag|parikh)\b/i.test(
      cleanQuery
    );

    if (looksLikeEtf) {
      const yahoo = await fetchYahooIndiaSnapshot(cleanQuery, isEn);
      return yahoo || fetchAmfiSnapshot(cleanQuery, isEn);
    }

    if (looksLikeFund) {
      const amfi = await fetchAmfiSnapshot(cleanQuery, isEn);
      return amfi || fetchYahooIndiaSnapshot(cleanQuery, isEn);
    }

    // Stock or ambiguous query: fetch Yahoo first, only query AMFI if Yahoo misses
    const yahoo = await fetchYahooIndiaSnapshot(cleanQuery, isEn);
    if (yahoo) return yahoo;
    return fetchAmfiSnapshot(cleanQuery, isEn);
  }

  app.post("/api/mf/research-lookup", async (req, res) => {
    try {
      const { query, lang } = req.body as { query?: string; lang?: "mr" | "en" };
      const cleanQuery = (query || "").trim();
      if (!cleanQuery || cleanQuery.length < 2) {
        res.status(400).json({ error: "Please enter a valid stock, mutual fund, or ETF name." });
        return;
      }

      const isEn = lang === "en";
      const cacheKey = `${cleanQuery.toLowerCase()}::${isEn ? "en" : "mr"}`;
      const cached = researchResponseCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        res.json(cached.payload);
        return;
      }

      const targetLang = isEn ? "English" : "Marathi (मराठी)";
      const ai = createGeminiClient();

      // Fetch real-time AMFI or NSE/BSE snapshot first (fast routed lookup)
      const liveSnapshot = await fetchLiveMarketSnapshot(cleanQuery, isEn);

      let responseText = "";
      let usedModel = GEMINI_MODEL;
      let groundingSources: Array<{ title: string; url: string }> = [];
      let aiError: unknown = null;

      if (liveSnapshot) {
        // Fast delta-enrichment path: live Price/NAV/Returns/Code are already verified via AMFI/Yahoo.
        // Ask Gemini 3.1 Flash Lite only for concise qualitative enrichment + ratios (~220 output tokens -> ~1.5-2.5s).
        const enrichSystemInstruction = `You are an Indian financial market analyst. Given a verified live market snapshot, output ONLY concise enrichment fields in ${targetLang} as a single JSON object:
{
  "marketCapOrAum": "e.g. ₹41,800 Cr AUM or ₹1.62 Lakh Cr M-Cap",
  "aumCroresNumeric": 0,
  "expenseRatioNum": 0,
  "minSipNum": 500,
  "extraMetrics": [{ "label": "Ratio/Detail", "value": "Value" }],
  "topHoldingsOrPeers": ["Item 1", "Item 2", "Item 3", "Item 4"],
  "summary": "2 crisp informative sentences about business/fund strategy & outlook.",
  "strengths": ["Short strength 1", "Short strength 2"],
  "risks": ["Short risk 1", "Short risk 2"],
  "investorSuitability": "1 short sentence on who should invest & horizon."
}
Keep extraMetrics to 3-4 key items (MF/ETF: Expense Ratio, Fund Manager, Benchmark, Exit Load; Stock: P/E Ratio, ROE, Debt/Equity, Dividend Yield). Keep all text brief.`;

        try {
          const fastResp = await withTimeout(
            ai.models.generateContent({
              model: "gemini-3.1-flash-lite",
              contents: `Enrich "${liveSnapshot.name}" (${liveSnapshot.entityType}):\n${liveSnapshot.rawContextJson}`,
              config: {
                systemInstruction: enrichSystemInstruction,
                responseMimeType: "application/json",
              },
            }),
            5500,
            "Fast research enrichment"
          );
          responseText = (fastResp.text ?? "").trim();
          usedModel = "gemini-3.1-flash-lite";
        } catch (fastErr) {
          aiError = fastErr;
        }
      } else {
        // Web Search grounding path only when live AMFI/Yahoo snapshot wasn't found
        const systemInstruction = `You are an expert Indian financial market research analyst (SEBI/NSE/BSE/AMFI Mutual Funds, ETFs, and Stocks).
Output language for descriptive fields: ${targetLang}.
Return ONLY a single valid JSON object matching:
{
  "entityType": "mutual_fund" | "etf" | "stock",
  "name": "Official Full Name",
  "symbolOrCode": "NSE/BSE symbol or AMFI code",
  "amcOrSector": "AMC Name or Sector",
  "subCategory": "Category",
  "assetClass": "equity" | "debt" | "others",
  "currentPriceOrNav": 0,
  "priceLabel": "NAV/CMP",
  "marketCapOrAum": "AUM or M-Cap",
  "aumCroresNumeric": 0,
  "returns": { "y1": "-", "y3": "-", "y5": "-", "y1Num": 0, "y3Num": 0, "y5Num": 0 },
  "expenseRatioNum": 0,
  "minSipNum": 500,
  "riskometer": "Low" | "Moderate" | "Moderately High" | "High" | "Very High",
  "keyMetrics": [{ "label": "Metric", "value": "Value" }],
  "topHoldingsOrPeers": ["Item 1", "Item 2", "Item 3", "Item 4"],
  "summary": "2-3 concise sentences.",
  "strengths": ["Point 1", "Point 2"],
  "risks": ["Risk 1", "Risk 2"],
  "investorSuitability": "1 concise sentence.",
  "asOfNote": "Reference disclaimer."
}`;
        try {
          const response = await withTimeout(
            ai.models.generateContent({
              model: GEMINI_MODEL,
              contents: `Search and provide concise up-to-date Indian market research JSON for: "${cleanQuery}"`,
              config: {
                systemInstruction,
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                tools: [{ googleSearch: {} }],
              },
            }),
            8500,
            "Grounded web search"
          );
          responseText = (response.text ?? "").trim();

          const rawChunks =
            response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
          const seenUrls = new Set<string>();
          for (const ch of rawChunks) {
            const web = (ch as { web?: { uri?: string; title?: string } }).web;
            if (web?.uri && !seenUrls.has(web.uri)) {
              seenUrls.add(web.uri);
              groundingSources.push({
                title: web.title || web.uri,
                url: web.uri,
              });
            }
          }
        } catch (primaryErr) {
          aiError = primaryErr;
          try {
            const fallbackModel = "gemini-3.1-flash-lite";
            const fallbackResp = await withTimeout(
              ai.models.generateContent({
                model: fallbackModel,
                contents: `Provide concise Indian market research JSON for: "${cleanQuery}"`,
                config: {
                  systemInstruction,
                  responseMimeType: "application/json",
                },
              }),
              5500,
              "Fallback research lookup"
            );
            responseText = (fallbackResp.text ?? "").trim();
            usedModel = fallbackModel;
            aiError = null;
          } catch (secondaryErr) {
            aiError = secondaryErr;
          }
        }
      }

      // If AI failed/timed out AND we still have real live AMFI/NSE market data, return the verified live market data immediately
      if (!responseText && aiError) {
        const { status, message } = formatGeminiError(aiError);
        if (liveSnapshot) {
          const fallbackPayload = {
            result: {
              entityType: liveSnapshot.entityType,
              name: liveSnapshot.name,
              symbolOrCode: liveSnapshot.symbolOrCode,
              amcOrSector: liveSnapshot.amcOrSector,
              subCategory: liveSnapshot.subCategory,
              assetClass: liveSnapshot.assetClass,
              currentPriceOrNav: liveSnapshot.currentPriceOrNav,
              priceLabel: liveSnapshot.priceLabel,
              marketCapOrAum: liveSnapshot.marketCapOrAum,
              aumCroresNumeric: 0,
              returns: liveSnapshot.returns,
              expenseRatioNum: liveSnapshot.entityType === "etf" ? 0.15 : 1.25,
              minSipNum: 500,
              riskometer: liveSnapshot.riskometer,
              keyMetrics: liveSnapshot.keyMetrics,
              topHoldingsOrPeers: [],
              summary: liveSnapshot.summary,
              strengths: [],
              risks: [],
              investorSuitability: isEn
                ? "Live AMFI/Exchange figures and reference links are displayed above (AI narrative service temporarily busy)."
                : "AMFI / एक्सचेंजवरील थेट ताजी किंमत व परतावा वर दाखवला आहे (AI सविस्तर विश्लेषण सेवा तात्पुरती व्यस्त आहे).",
              asOfNote: liveSnapshot.asOfNote,
            },
            sources: liveSnapshot.sources,
            model: "live-market-feed",
            notice: isEn
              ? "Live market prices & returns fetched directly from AMFI / Exchange."
              : "थेट बाजारभाव व परतावा AMFI / एक्सचेंजवरून त्वरित दाखवला आहे.",
          };
          res.json(fallbackPayload);
          return;
        }
        res.status(status).json({ error: message });
        return;
      }

      // Safely extract JSON object from AI output
      let aiJson: Record<string, unknown> | null = null;
      try {
        const stripped = responseText
          .replace(/^```json\s*/i, "")
          .replace(/^```\s*/i, "")
          .replace(/```\s*$/i, "")
          .trim();
        const firstBrace = stripped.indexOf("{");
        const lastBrace = stripped.lastIndexOf("}");
        if (firstBrace !== -1 && lastBrace > firstBrace) {
          aiJson = JSON.parse(stripped.slice(firstBrace, lastBrace + 1));
        }
      } catch {
        aiJson = null;
      }

      let parsedData: Record<string, unknown>;
      if (liveSnapshot) {
        const extraMetrics = Array.isArray(aiJson?.extraMetrics)
          ? (aiJson.extraMetrics as Array<{ label: string; value: string }>)
          : [];
        const mergedMetrics = [...liveSnapshot.keyMetrics, ...extraMetrics].slice(0, 8);

        parsedData = {
          entityType: liveSnapshot.entityType,
          name: liveSnapshot.name,
          symbolOrCode: liveSnapshot.symbolOrCode,
          amcOrSector: liveSnapshot.amcOrSector,
          subCategory: liveSnapshot.subCategory,
          assetClass: liveSnapshot.assetClass,
          currentPriceOrNav: liveSnapshot.currentPriceOrNav,
          priceLabel: liveSnapshot.priceLabel,
          marketCapOrAum:
            (typeof aiJson?.marketCapOrAum === "string" && aiJson.marketCapOrAum) ||
            liveSnapshot.marketCapOrAum,
          aumCroresNumeric: Number(aiJson?.aumCroresNumeric) || 0,
          returns: liveSnapshot.returns,
          expenseRatioNum:
            Number(aiJson?.expenseRatioNum) > 0
              ? Number(aiJson?.expenseRatioNum)
              : liveSnapshot.entityType === "etf"
                ? 0.15
                : 1.25,
          minSipNum: Number(aiJson?.minSipNum) >= 100 ? Number(aiJson?.minSipNum) : 500,
          riskometer: liveSnapshot.riskometer,
          keyMetrics: mergedMetrics,
          topHoldingsOrPeers: Array.isArray(aiJson?.topHoldingsOrPeers)
            ? aiJson.topHoldingsOrPeers
            : [],
          summary:
            (typeof aiJson?.summary === "string" && aiJson.summary) ||
            liveSnapshot.summary,
          strengths: Array.isArray(aiJson?.strengths) ? aiJson.strengths : [],
          risks: Array.isArray(aiJson?.risks) ? aiJson.risks : [],
          investorSuitability:
            (typeof aiJson?.investorSuitability === "string" && aiJson.investorSuitability) || "",
          asOfNote: liveSnapshot.asOfNote,
        };
      } else if (aiJson) {
        parsedData = aiJson;
      } else {
        parsedData = {
          entityType: "stock",
          name: cleanQuery,
          symbolOrCode: cleanQuery.toUpperCase(),
          amcOrSector: isEn ? "Market Research" : "बाजार संशोधन",
          subCategory: isEn ? "AI Research Summary" : "AI विश्लेषण",
          assetClass: "equity",
          currentPriceOrNav: 0,
          priceLabel: "-",
          marketCapOrAum: "-",
          aumCroresNumeric: 0,
          returns: { y1: "-", y3: "-", y5: "-", y1Num: 0, y3Num: 0, y5Num: 0 },
          expenseRatioNum: 0,
          minSipNum: 500,
          riskometer: "Very High",
          keyMetrics: [],
          topHoldingsOrPeers: [],
          summary: responseText,
          strengths: [],
          risks: [],
          investorSuitability: "",
          asOfNote: "",
        };
      }

      const combinedSources = [...groundingSources];
      if (liveSnapshot) {
        const seen = new Set(combinedSources.map((s) => s.url));
        for (const s of liveSnapshot.sources) {
          if (!seen.has(s.url)) {
            seen.add(s.url);
            combinedSources.push(s);
          }
        }
      }

      const successPayload = {
        result: parsedData,
        sources: combinedSources.slice(0, 6),
        model: usedModel,
      };
      if (researchResponseCache.size > 100) {
        const firstKey = researchResponseCache.keys().next().value;
        if (firstKey) researchResponseCache.delete(firstKey);
      }
      researchResponseCache.set(cacheKey, {
        expiresAt: Date.now() + RESEARCH_CACHE_TTL_MS,
        payload: successPayload,
      });

      res.json(successPayload);
    } catch (err: unknown) {
      console.error("Gemini research-lookup error:", err);
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  const formatJourneyShortDate = (ms: number): string => {
    const d = new Date(ms);
    const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  };

  const formatJourneyMonthYear = (ms: number): string => {
    const d = new Date(ms);
    const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
    return `${months[d.getMonth()]} ${d.getFullYear()}`;
  };

  async function fetchHistoricalNavSeries(name: string, etfSymbol: string): Promise<{
    navSeries: Array<{ ms: number; dateStr: string; nav: number }>;
    officialName: string;
    fundHouse: string;
    category: string;
    sourceType: "amfi" | "yahoo";
  }> {
    let navSeries: Array<{ ms: number; dateStr: string; nav: number }> = [];
    let officialName = name;
    let fundHouse = "";
    let category = "";
    let sourceType: "amfi" | "yahoo" = "amfi";

    const searchCandidates = [
      name,
      name.replace(/\s*-\s*(Regular|Direct).*$/i, "").trim(),
      name.replace(/\b(Fund|Plan|Growth|Direct|Regular)\b/gi, " ").replace(/\s+/g, " ").trim(),
    ].filter((q, idx, arr) => q.length >= 3 && arr.indexOf(q) === idx);

    if (!etfSymbol) {
      for (const q of searchCandidates) {
        try {
          const sResp = await fetch(`https://api.mfapi.in/mf/search?q=${encodeURIComponent(q)}`, {
            signal: AbortSignal.timeout(4500),
          });
          if (!sResp.ok) continue;
          const matches = (await sResp.json()) as Array<{ schemeCode: number; schemeName: string }>;
          if (!Array.isArray(matches) || matches.length === 0) continue;

          const wantsDirect = /direct/i.test(name);
          const preferred =
            matches.find(
              (m) =>
                (wantsDirect ? /direct/i.test(m.schemeName) : /regular/i.test(m.schemeName)) &&
                /growth/i.test(m.schemeName) &&
                !/idcw|dividend|bonus/i.test(m.schemeName)
            ) ||
            matches.find(
              (m) => /growth/i.test(m.schemeName) && !/idcw|dividend|bonus/i.test(m.schemeName)
            ) ||
            matches[0];

          const detailResp = await fetch(`https://api.mfapi.in/mf/${preferred.schemeCode}`, {
            signal: AbortSignal.timeout(5500),
          });
          if (!detailResp.ok) continue;
          const detail = (await detailResp.json()) as {
            meta?: { fund_house?: string; scheme_category?: string; scheme_name?: string };
            data?: Array<{ date: string; nav: string }>;
          };
          if (Array.isArray(detail.data) && detail.data.length > 30) {
            officialName = detail.meta?.scheme_name || preferred.schemeName;
            fundHouse = detail.meta?.fund_house || "";
            category = detail.meta?.scheme_category || "";
            sourceType = "amfi";
            navSeries = detail.data
              .map((pt) => {
                const navVal = parseFloat(pt.nav);
                const ms = parseDmyDate(pt.date);
                return { ms, dateStr: pt.date, nav: navVal };
              })
              .filter((p) => p.ms > 0 && Number.isFinite(p.nav) && p.nav > 0)
              .sort((a, b) => a.ms - b.ms);
            break;
          }
        } catch {
          // continue trying next candidate
        }
      }
    }

    if (navSeries.length < 30) {
      try {
        const yQuery = etfSymbol ? `${etfSymbol}.NS` : name;
        const chartResp = await fetch(
          `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yQuery)}?range=10y&interval=1wk`,
          { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(5000) }
        );
        if (chartResp.ok) {
          const cData = (await chartResp.json()) as {
            chart?: {
              result?: Array<{
                meta?: { longName?: string; fullExchangeName?: string };
                timestamp?: number[];
                indicators?: { quote?: Array<{ close?: Array<number | null> }> };
              }>;
            };
          };
          const r0 = cData.chart?.result?.[0];
          const ts = r0?.timestamp || [];
          const closes = r0?.indicators?.quote?.[0]?.close || [];
          const pts: Array<{ ms: number; dateStr: string; nav: number }> = [];
          for (let i = 0; i < ts.length; i++) {
            const c = closes[i];
            if (typeof c === "number" && Number.isFinite(c) && c > 0) {
              const ms = ts[i] * 1000;
              pts.push({ ms, dateStr: formatJourneyShortDate(ms), nav: c });
            }
          }
          if (pts.length >= 20) {
            navSeries = pts;
            officialName = r0?.meta?.longName || name;
            fundHouse = r0?.meta?.fullExchangeName || "NSE";
            sourceType = "yahoo";
          }
        }
      } catch {
        // ignore Yahoo errors
      }
    }

    return { navSeries, officialName, fundHouse, category, sourceType };
  }

  // 4. Historical Growth Journey, Major Drawdowns & Recovery Metrics for Visual Quotation Poster
  app.get("/api/mf/scheme-journey", async (req, res) => {
    try {
      const name = String(req.query.name || "").trim();
      const etfSymbol = String(req.query.etfSymbol || "").trim();
      const mode = String(req.query.mode || "lumpsum") === "sip" ? "sip" : "lumpsum";
      const rawAmount = Number(req.query.amount || 1000000);
      const amount = Number.isFinite(rawAmount) && rawAmount > 0 ? rawAmount : 1000000;

      if (!name && !etfSymbol) {
        res.status(400).json({ found: false, error: "Scheme name or symbol is required." });
        return;
      }

      const { navSeries, officialName, fundHouse, category, sourceType } =
        await fetchHistoricalNavSeries(name, etfSymbol);

      if (navSeries.length < 20) {
        res.json({ found: false });
        return;
      }

      // Cap journey horizon cleanly at up to 14 years for crisp visual clarity
      const latestPt = navSeries[navSeries.length - 1];
      const maxStartMs = latestPt.ms - 14 * 365.25 * 86400 * 1000;
      const trimmedSeries = navSeries.filter((p) => p.ms >= maxStartMs);
      const series = trimmedSeries.length >= 30 ? trimmedSeries : navSeries;

      const startPt = series[0];
      const latestNav = series[series.length - 1].nav;

      // Compute portfolio value series (either Lumpsum or monthly SIP)
      let totalInvested = 0;
      let totalUnits = 0;
      let lastSipMonthKey = "";

      const valuedSeries = series.map((pt) => {
        if (mode === "lumpsum") {
          totalInvested = amount;
          totalUnits = amount / startPt.nav;
          return {
            ms: pt.ms,
            nav: pt.nav,
            value: totalUnits * pt.nav,
          };
        } else {
          const d = new Date(pt.ms);
          const mKey = `${d.getFullYear()}-${d.getMonth()}`;
          if (mKey !== lastSipMonthKey) {
            lastSipMonthKey = mKey;
            totalInvested += amount;
            totalUnits += amount / pt.nav;
          }
          return {
            ms: pt.ms,
            nav: pt.nav,
            value: totalUnits * pt.nav,
          };
        }
      });

      const finalValue = valuedSeries[valuedSeries.length - 1].value;

      // Detect NAV drawdown & recovery cycles (>= 8% fall from running peak)
      interface CycleRaw {
        peakIdx: number;
        troughIdx: number;
        recoveryIdx: number | null;
        dropPct: number;
      }

      const allCycles: CycleRaw[] = [];
      let peakIdx = 0;
      let troughIdx = 0;
      let worstDrop = 0;

      for (let i = 1; i < valuedSeries.length; i++) {
        const curNav = valuedSeries[i].nav;
        const peakNav = valuedSeries[peakIdx].nav;

        if (curNav >= peakNav) {
          if (worstDrop <= -8) {
            allCycles.push({
              peakIdx,
              troughIdx,
              recoveryIdx: i,
              dropPct: Number(worstDrop.toFixed(1)),
            });
          }
          peakIdx = i;
          troughIdx = i;
          worstDrop = 0;
        } else {
          const drop = ((curNav - peakNav) / peakNav) * 100;
          if (drop < worstDrop) {
            worstDrop = drop;
            troughIdx = i;
          }
        }
      }

      if (worstDrop <= -8) {
        allCycles.push({
          peakIdx,
          troughIdx,
          recoveryIdx: null,
          dropPct: Number(worstDrop.toFixed(1)),
        });
      }

      const topCycles = [...allCycles]
        .sort((a, b) => a.dropPct - b.dropPct)
        .slice(0, 4)
        .sort((a, b) => a.peakIdx - b.peakIdx);

      let prevHighNav = startPt.nav;
      let prevHighMs = startPt.ms;
      for (let i = 0; i < valuedSeries.length - 1; i++) {
        if (valuedSeries[i].nav > prevHighNav) {
          prevHighNav = valuedSeries[i].nav;
          prevHighMs = valuedSeries[i].ms;
        }
      }

      const milestoneMap = new Map<
        number,
        {
          kind: "start" | "high" | "low" | "recovery" | "latest";
          dropLabel?: string;
        }
      >();
      milestoneMap.set(0, { kind: "start" });
      milestoneMap.set(valuedSeries.length - 1, { kind: "latest" });

      for (const cy of topCycles) {
        milestoneMap.set(cy.peakIdx, { kind: "high" });
        milestoneMap.set(cy.troughIdx, {
          kind: "low",
          dropLabel: `${cy.dropPct.toFixed(1)}%`,
        });
        if (cy.recoveryIdx !== null && cy.recoveryIdx < valuedSeries.length - 1) {
          milestoneMap.set(cy.recoveryIdx, { kind: "recovery" });
        }
      }

      const sampleIndices = new Set<number>(milestoneMap.keys());
      const step = Math.max(1, Math.floor(valuedSeries.length / 44));
      for (let i = 0; i < valuedSeries.length; i += step) {
        sampleIndices.add(i);
      }

      const sortedIndices = Array.from(sampleIndices).sort((a, b) => a - b);
      const chartPoints = sortedIndices.map((idx) => {
        const pt = valuedSeries[idx];
        const m = milestoneMap.get(idx);
        return {
          dateLabel: formatJourneyShortDate(pt.ms),
          shortDate: formatJourneyMonthYear(pt.ms),
          value: Math.round(pt.value),
          nav: Number(pt.nav.toFixed(4)),
          kind: m?.kind || null,
          dropLabel: m?.dropLabel || null,
        };
      });

      const drawdowns = topCycles.map((cy) => {
        const p = valuedSeries[cy.peakIdx];
        const t = valuedSeries[cy.troughIdx];
        const r = cy.recoveryIdx !== null ? valuedSeries[cy.recoveryIdx] : null;
        const recoveryMonths = r
          ? Math.max(1, Math.round(((r.ms - p.ms) / (30.44 * 86400 * 1000)) * 10) / 10)
          : null;

        return {
          periodLabel: `${formatJourneyMonthYear(p.ms)} – ${formatJourneyMonthYear(t.ms)}`,
          cycleYear: `${new Date(p.ms).getFullYear()}${
            new Date(t.ms).getFullYear() !== new Date(p.ms).getFullYear()
              ? `–${String(new Date(t.ms).getFullYear()).slice(-2)}`
              : ""
          }`,
          dropPct: cy.dropPct,
          peakValue: Math.round(p.value),
          troughValue: Math.round(t.value),
          peakNav: Number(p.nav.toFixed(2)),
          troughNav: Number(t.nav.toFixed(2)),
          peakDate: formatJourneyShortDate(p.ms),
          troughDate: formatJourneyShortDate(t.ms),
          recoveryDate: r ? formatJourneyShortDate(r.ms) : null,
          recoveryMonths,
        };
      });

      res.json({
        found: true,
        source: sourceType,
        journey: {
          officialName,
          fundHouse,
          category,
          mode,
          inputAmount: amount,
          totalInvested: Math.round(totalInvested),
          finalValue: Math.round(finalValue),
          startingNav: Number(startPt.nav.toFixed(4)),
          unitsAllotted: Number(totalUnits.toFixed(2)),
          startDate: formatJourneyShortDate(startPt.ms),
          latestNav: Number(latestNav.toFixed(4)),
          latestDate: formatJourneyShortDate(latestPt.ms),
          previousHighNav: Number(prevHighNav.toFixed(4)),
          previousHighDate: formatJourneyShortDate(prevHighMs),
          yearsSpan: Number(((latestPt.ms - startPt.ms) / (365.25 * 86400 * 1000)).toFixed(1)),
          drawdowns,
          chartPoints,
        },
      });
    } catch (err) {
      console.error("scheme-journey error:", err);
      res.json({ found: false });
    }
  });

  // 5. Multi-Fund Comparison Visual Journey (Aligned Common Horizon for Both SIP & Lumpsum)
  app.post("/api/mf/compare-journey", async (req, res) => {
    try {
      const body = req.body as {
        schemes?: Array<{
          id?: string;
          schemeName?: string;
          etfSymbol?: string;
          expectedReturnPct?: number;
        }>;
        sipAmount?: number;
        lumpsumAmount?: number;
      };

      const inputSchemes = Array.isArray(body.schemes) ? body.schemes.slice(0, 5) : [];
      if (inputSchemes.length < 2) {
        res.status(400).json({ found: false, error: "At least 2 schemes are required for comparison." });
        return;
      }

      const sipAmount =
        Number.isFinite(Number(body.sipAmount)) && Number(body.sipAmount) > 0
          ? Number(body.sipAmount)
          : 5000;
      const lumpsumAmount =
        Number.isFinite(Number(body.lumpsumAmount)) && Number(body.lumpsumAmount) > 0
          ? Number(body.lumpsumAmount)
          : 100000;

      const fetched = await Promise.all(
        inputSchemes.map(async (s, idx) => {
          const name = String(s.schemeName || "").trim();
          const etfSymbol = String(s.etfSymbol || "").trim();
          const data = await fetchHistoricalNavSeries(name, etfSymbol);
          return {
            id: s.id || `CMP-${idx}`,
            inputName: name,
            expectedReturnPct: Number(s.expectedReturnPct) || 14,
            ...data,
          };
        })
      );

      const liveItems = fetched.filter((f) => f.navSeries.length >= 20);
      if (liveItems.length === 0) {
        res.json({ found: false });
        return;
      }

      const maxStartMs = Math.max(...liveItems.map((x) => x.navSeries[0].ms));
      const minEndMs = Math.min(...liveItems.map((x) => x.navSeries[x.navSeries.length - 1].ms));

      let commonStartMs = maxStartMs;
      let commonEndMs = minEndMs;

      if (commonEndMs - commonStartMs < 120 * 86400 * 1000) {
        commonEndMs = Math.max(...liveItems.map((x) => x.navSeries[x.navSeries.length - 1].ms));
        commonStartMs = commonEndMs - 5 * 365.25 * 86400 * 1000;
      } else {
        const cap14 = commonEndMs - 14 * 365.25 * 86400 * 1000;
        if (commonStartMs < cap14) commonStartMs = cap14;
      }

      const yearsSpan = Math.max(
        0.5,
        Number(((commonEndMs - commonStartMs) / (365.25 * 86400 * 1000)).toFixed(1))
      );

      const STEPS = 38;
      const timelineMs: number[] = [];
      for (let i = 0; i < STEPS; i++) {
        timelineMs.push(
          Math.round(commonStartMs + (i / (STEPS - 1)) * (commonEndMs - commonStartMs))
        );
      }

      const calcTotalMonths = (() => {
        const startD = new Date(commonStartMs);
        const endD = new Date(commonEndMs);
        return Math.max(
          1,
          (endD.getFullYear() - startD.getFullYear()) * 12 + (endD.getMonth() - startD.getMonth()) + 1
        );
      })();

      const funds = fetched.map((f) => {
        const inRange = f.navSeries.filter((p) => p.ms >= commonStartMs && p.ms <= commonEndMs);

        if (inRange.length >= 10) {
          const startNav = inRange[0].nav;
          const latestNav = inRange[inRange.length - 1].nav;

          const lumpUnits = lumpsumAmount / startNav;
          let maxDropPct = 0;
          let ddPeakMs = inRange[0].ms;
          let ddTroughMs = inRange[0].ms;
          let activePeakMs = inRange[0].ms;
          let deepestRecoveryMonths: number | null = null;

          let curPeakIdx = 0;
          let curWorst = 0;
          let curTroughIdx = 0;
          let bestCycle: { peakIdx: number; troughIdx: number; recIdx: number | null; drop: number } | null = null;

          for (let i = 1; i < inRange.length; i++) {
            const cNav = inRange[i].nav;
            const pNav = inRange[curPeakIdx].nav;
            if (cNav >= pNav) {
              if (curWorst < (bestCycle?.drop ?? 0)) {
                bestCycle = {
                  peakIdx: curPeakIdx,
                  troughIdx: curTroughIdx,
                  recIdx: i,
                  drop: curWorst,
                };
              }
              curPeakIdx = i;
              curTroughIdx = i;
              curWorst = 0;
              activePeakMs = inRange[i].ms;
            } else {
              const drop = ((cNav - pNav) / pNav) * 100;
              if (drop < curWorst) {
                curWorst = drop;
                curTroughIdx = i;
              }
              if (drop < maxDropPct) {
                maxDropPct = drop;
                ddPeakMs = activePeakMs;
                ddTroughMs = inRange[i].ms;
              }
            }
          }
          if (curWorst < (bestCycle?.drop ?? 0)) {
            bestCycle = {
              peakIdx: curPeakIdx,
              troughIdx: curTroughIdx,
              recIdx: null,
              drop: curWorst,
            };
          }
          if (bestCycle && bestCycle.recIdx !== null) {
            deepestRecoveryMonths = Math.max(
              1,
              Math.round(
                ((inRange[bestCycle.recIdx].ms - inRange[bestCycle.peakIdx].ms) /
                  (30.44 * 86400 * 1000)) *
                  10
              ) / 10
            );
          }

          let sipInvestedTotal = 0;
          let sipUnitsTotal = 0;
          let lastMKey = "";
          const sipPts = inRange.map((pt) => {
            const d = new Date(pt.ms);
            const mKey = `${d.getFullYear()}-${d.getMonth()}`;
            if (mKey !== lastMKey) {
              lastMKey = mKey;
              sipInvestedTotal += sipAmount;
              sipUnitsTotal += sipAmount / pt.nav;
            }
            return { ms: pt.ms, invested: sipInvestedTotal, value: sipUnitsTotal * pt.nav };
          });

          const sampleValueAt = (
            arr: Array<{ ms: number; value: number; invested?: number }>,
            targetMs: number
          ) => {
            let lo = 0;
            let hi = arr.length - 1;
            let best = 0;
            while (lo <= hi) {
              const mid = (lo + hi) >> 1;
              if (arr[mid].ms <= targetMs) {
                best = mid;
                lo = mid + 1;
              } else {
                hi = mid - 1;
              }
            }
            return arr[best];
          };

          const lumpPts = inRange.map((pt) => ({ ms: pt.ms, value: lumpUnits * pt.nav }));
          const lumpTimelineValues = timelineMs.map((t) => Math.round(sampleValueAt(lumpPts, t).value));
          const sipTimelineValues = timelineMs.map((t) => Math.round(sampleValueAt(sipPts, t).value));
          const sipTimelineInvested = timelineMs.map(
            (t) => Math.round(sampleValueAt(sipPts, t).invested || sipAmount)
          );

          const lumpFinal = Math.round(lumpUnits * latestNav);
          const sipFinal = Math.round(sipUnitsTotal * latestNav);
          const lumpCagr =
            yearsSpan > 0 && lumpFinal > 0 && lumpsumAmount > 0
              ? Number(((Math.pow(lumpFinal / lumpsumAmount, 1 / yearsSpan) - 1) * 100).toFixed(1))
              : 0;
          const sipAbsReturnPct =
            sipInvestedTotal > 0
              ? Number((((sipFinal - sipInvestedTotal) / sipInvestedTotal) * 100).toFixed(1))
              : 0;

          return {
            id: f.id,
            officialName: f.officialName || f.inputName,
            fundHouse: f.fundHouse,
            category: f.category,
            isLiveSource: true,
            startingNav: Number(startNav.toFixed(2)),
            latestNav: Number(latestNav.toFixed(2)),
            maxDrawdownPct: Number(maxDropPct.toFixed(1)),
            drawdownPeriod: `${formatJourneyMonthYear(ddPeakMs)} – ${formatJourneyMonthYear(ddTroughMs)}`,
            recoveryMonths: deepestRecoveryMonths,
            sip: {
              totalInvested: Math.round(sipInvestedTotal),
              finalValue: sipFinal,
              unitsAllotted: Number(sipUnitsTotal.toFixed(2)),
              absGainPct: sipAbsReturnPct,
              timelineValues: sipTimelineValues,
              timelineInvested: sipTimelineInvested,
            },
            lumpsum: {
              totalInvested: Math.round(lumpsumAmount),
              finalValue: lumpFinal,
              unitsAllotted: Number(lumpUnits.toFixed(2)),
              cagrPct: lumpCagr,
              timelineValues: lumpTimelineValues,
            },
          };
        }

        const rate = Math.max(6, Math.min(28, f.expectedReturnPct || 14)) / 100;
        const rM = rate / 12;
        const lumpTimelineValues = timelineMs.map((t) => {
          const y = Math.max(0, (t - commonStartMs) / (365.25 * 86400 * 1000));
          return Math.round(lumpsumAmount * Math.pow(1 + rate, y));
        });
        const sipTimelineInvested = timelineMs.map((t) => {
          const m = Math.max(1, Math.round((t - commonStartMs) / (30.44 * 86400 * 1000) + 1));
          return m * sipAmount;
        });
        const sipTimelineValues = timelineMs.map((t) => {
          const m = Math.max(1, Math.round((t - commonStartMs) / (30.44 * 86400 * 1000) + 1));
          return Math.round(sipAmount * ((Math.pow(1 + rM, m) - 1) / rM) * (1 + rM));
        });

        const lumpFinal = lumpTimelineValues[lumpTimelineValues.length - 1];
        const sipFinal = sipTimelineValues[sipTimelineValues.length - 1];
        const sipInvestedTotal = calcTotalMonths * sipAmount;

        return {
          id: f.id,
          officialName: f.inputName,
          fundHouse: "",
          category: "",
          isLiveSource: false,
          startingNav: 0,
          latestNav: 0,
          maxDrawdownPct: -18.0,
          drawdownPeriod: "-",
          recoveryMonths: null,
          sip: {
            totalInvested: sipInvestedTotal,
            finalValue: sipFinal,
            unitsAllotted: 0,
            absGainPct:
              sipInvestedTotal > 0
                ? Number((((sipFinal - sipInvestedTotal) / sipInvestedTotal) * 100).toFixed(1))
                : 0,
            timelineValues: sipTimelineValues,
            timelineInvested: sipTimelineInvested,
          },
          lumpsum: {
            totalInvested: Math.round(lumpsumAmount),
            finalValue: lumpFinal,
            unitsAllotted: 0,
            cagrPct: Number((rate * 100).toFixed(1)),
            timelineValues: lumpTimelineValues,
          },
        };
      });

      res.json({
        found: true,
        comparison: {
          startDate: formatJourneyShortDate(commonStartMs),
          latestDate: formatJourneyShortDate(commonEndMs),
          yearsSpan,
          sipAmount,
          lumpsumAmount,
          timelineLabels: timelineMs.map((t) => formatJourneyMonthYear(t)),
          funds,
        },
      });
    } catch (err) {
      console.error("compare-journey error:", err);
      res.json({ found: false });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
