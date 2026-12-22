import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const DOC_CATEGORIES = [
  'Rescheduling Application',
  'Customer Outstanding Report',
  'Performance / Repayment Report',
  'Latest CIB Report',
  'Latest Financial Statements',
  'Projected Financial Statements',
  'Mortgage Deeds & Property Schedules',
  'Latest Valuation Reports',
  'Branch Proposal',
  'Account Statement (Down Payment)',
  'Previous Sanction Advices',
  'Branch Visit Report',
  'Other Supporting Documents',
  'Unclassified / Needs Confirmation',
];

function formatApiError(err: unknown): { status: number; message: string } {
  const e = err as { status?: number; message?: string; code?: number };
  const msg = e?.message || String(err);
  if (msg.includes('GEMINI_API_KEY') || msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'API key issue. Please check your Gemini API key in Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || e?.status === 429) {
    return {
      status: 429,
      message: 'Rate limit or quota reached. Please wait briefly and try again.',
    };
  }
  return { status: e?.status && e.status >= 400 && e.status < 600 ? e.status : 500, message: msg };
}

function buildInputBlocks(
  files: Array<{
    name: string;
    mimeType: string;
    base64Data?: string;
    extractedText?: string;
    userCategory?: string;
  }>,
  instructionText: string
): Array<Record<string, unknown>> {
  const blocks: Array<Record<string, unknown>> = [];

  for (const f of files) {
    blocks.push({
      type: 'text',
      text: `--- DOCUMENT: ${f.name} (MIME: ${f.mimeType}${f.userCategory ? `, User Tag: ${f.userCategory}` : ''}) ---`,
    });

    if (f.extractedText && f.extractedText.trim().length > 0) {
      blocks.push({
        type: 'text',
        text: f.extractedText.slice(0, 120000),
      });
    } else if (f.base64Data && (f.mimeType === 'application/pdf' || f.mimeType.startsWith('image/'))) {
      blocks.push({
        type: f.mimeType === 'application/pdf' ? 'document' : 'image',
        mime_type: f.mimeType,
        data: f.base64Data,
      });
    } else {
      blocks.push({
        type: 'text',
        text: `[File "${f.name}" had no extractable text or supported binary content. Do not invent facts from it.]`,
      });
    }
  }

  blocks.push({ type: 'text', text: instructionText });
  return blocks;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, hasKey: Boolean(process.env.GEMINI_API_KEY) });
});

app.post('/api/documents/analyze', async (req, res) => {
  try {
    const { files } = req.body as {
      files: Array<{
        id: string;
        name: string;
        mimeType: string;
        base64Data?: string;
        extractedText?: string;
        userCategory?: string;
      }>;
    };

    if (!Array.isArray(files) || files.length === 0) {
      res.status(400).json({ error: 'No files provided for analysis.' });
      return;
    }

    const ai = getGeminiClient();
    const results: Array<Record<string, unknown>> = [];

    for (const file of files) {
      const prompt = `You are a senior Bangladeshi Islamic banking credit analyst scrutinizing a supporting document for a Sammilito Islami Bank PLC loan rescheduling memo.

Examine the uploaded document "${file.name}" thoroughly (including scanned pages, financial tables, handwritten annotations if legible, multi-page content, Grand Total vs Product Total distinctions, dates, account numbers, and surveyor valuations).

Classify it strictly into ONE of these exact categories:
${DOC_CATEGORIES.map((c) => `- ${c}`).join('\n')}

Recognition rules:
- Customer Outstanding Reports contain columns like "Princ Out", "Charge", "Profit Out", "Compensation", "Unapplied Pro", "NET Out" and Grand Total rows.
- Performance / Repayment Reports contain "Product Name", "Recovery Amt.", "Product Total", and "Customer Total" fields plus the report "as on" date.
- Latest Valuation Reports contain Market Value (MV) and Forced Sale Value (FSV) assessments by Branch/Surveyor/AV Cell.
- Branch Proposals contain proposed rescheduling terms, tenure, down payment, gestation, limits (Original / RSD), justification, and branch recommendation.
- Account Statement (Down Payment) shows bank transactions, account number, balance as on date, and deposit evidence.
- Other Supporting Documents includes ANY extra relevant records (e.g., legal notices, court orders, audit replies, regulatory letters, trade licenses, TIN/BIN/RJSC certificates, IRC/ERC, fire/environment certificates, credit rating reports, insurance policies, personal guarantees, director profiles, board resolutions, emails/memos). Scrutinize these thoroughly and list every relevant memo section (Sections 1–26) in \`multiSectionRelevance\`.
- Never fabricate or guess numbers that are not clearly present in the document. Preserve exact raw BDT numbers and note units (e.g. BDT vs Million BDT vs Lakh).

Return valid JSON matching the requested schema.`;

      const inputBlocks = buildInputBlocks([file], prompt);

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputBlocks as never,
        system_instruction:
          'You are an accurate banking document scrutiny analyst. Extract only verified documentary facts. Never invent values. Clearly flag unreadable pages, missing totals, or ambiguous category assignments.',
        generation_config: { thinking_level: 'medium' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              detectedCategory: { type: 'string' },
              confidence: { type: 'number', description: '0 to 100 confidence percentage' },
              needsCategoryConfirmation: { type: 'boolean' },
              documentDate: { type: 'string' },
              pageCountDetected: { type: 'string' },
              relevantPages: { type: 'array', items: { type: 'string' } },
              customerName: { type: 'string' },
              accountNumbers: { type: 'array', items: { type: 'string' } },
              branchName: { type: 'string' },
              currencyUnitDetected: { type: 'string' },
              keyFinancialFindings: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    value: { type: 'string' },
                    sourceField: { type: 'string' },
                    totalType: { type: 'string' },
                    pageRef: { type: 'string' },
                  },
                  required: ['label', 'value'],
                },
              },
              missingOrUnreadable: { type: 'array', items: { type: 'string' } },
              summary: { type: 'string' },
              multiSectionRelevance: { type: 'array', items: { type: 'string' } },
            },
            required: [
              'detectedCategory',
              'confidence',
              'needsCategoryConfirmation',
              'summary',
              'keyFinancialFindings',
              'missingOrUnreadable',
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim() || '{}';
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = {
          detectedCategory: file.userCategory || 'Unclassified / Needs Confirmation',
          confidence: 0,
          needsCategoryConfirmation: true,
          summary: rawText.slice(0, 400),
          keyFinancialFindings: [],
          missingOrUnreadable: ['Could not parse structured extraction JSON cleanly.'],
        };
      }

      results.push({
        fileId: file.id,
        fileName: file.name,
        ...parsed,
      });
    }

    res.json({ results });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/memo/synthesize', async (req, res) => {
  try {
    const { files, docAnalyses, lockedSections, sampleTemplateSummary } = req.body as {
      files: Array<{
        id: string;
        name: string;
        mimeType: string;
        base64Data?: string;
        extractedText?: string;
        userCategory?: string;
      }>;
      docAnalyses?: Array<Record<string, unknown>>;
      lockedSections?: string[];
      sampleTemplateSummary?: string;
    };

    if (!Array.isArray(files) || files.length === 0) {
      res.status(400).json({ error: 'Upload at least one document before generating the memo.' });
      return;
    }

    const ai = getGeminiClient();

    const synthesisPrompt = `You are a senior banking credit analyst preparing the official 8-page Loan Rescheduling Memo for Sammilito Islami Bank PLC (Union Bank Unit, Special Asset Management Division, Head Office, Dhaka).

Scrutinize ALL uploaded documents collectively and cross-reference every figure, date, account number, and condition.

CRITICAL FINANCIAL MAPPING RULES (EXACT — DO NOT VIOLATE):
1. All raw monetary values must be extracted in **raw BDT** into the \`rawBdt\` fields OR exact string representation, AND specify \`unitDetected\` ("BDT", "Lakh", or "Million") so the deterministic calculator can accurately convert EVERYTHING to **Million BDT up to 4 decimal places**. Never guess or fabricate numbers. Leave unavailable monetary fields as "".
2. **Main Rescheduling Liability Table (Page 1)**:
   - \`mode\`: From Performance Report "Product Name" field (or Branch Proposal if Performance Report is missing).
   - \`originalLimit\`, \`rsdLimit\`: From Branch Proposal (raw numeric string in \`unitDetected\` or exact Million BDT).
   - \`asOnDate\`: From Performance Report date (DO NOT use today's computer date!).
   - \`principal\`: Customer Outstanding Report -> **Grand Total** of **"Princ Out"** column (both O/S as on & To be rescheduled Amount).
   - \`charges\`: Customer Outstanding Report -> **Grand Total** of **"Charge"** column (both O/S as on & To be rescheduled Amount).
   - \`gestationRent\`: MUST BE "" (blank!).
   - \`chargedProfit\`: Customer Outstanding Report -> **Grand Total** of **"Profit Out"** column (both O/S as on & To be rescheduled Amount).
   - \`compensation\`: Customer Outstanding Report -> **Grand Total** of **"Compensation"** column (both O/S as on & To be rescheduled Amount).
   - \`unchargedCompensation\`: Customer Outstanding Report -> **Grand Total** of **"Unapplied Pro"** column (both O/S as on & To be rescheduled Amount).
   - \`unchargedProfitIBB\`: MUST BE "" (blank!).
   - \`repaymentTillDate\`: Performance Report -> **Product Total** (NOT Grand Total!) of **"Recovery Amt."** column (O/S column only; reschedule column MUST BE "").
   - \`grandTotal\`: Customer Outstanding Report -> **Grand Total** of **"NET Out"** column (both O/S as on & To be rescheduled Amount).
   - Never confuse Product Total with Grand Total!
3. **Security Value**: MV and FSV from the latest applicable Valuation Report (surveyor assessment). Do not double count individual properties.
4. **Down Payment**: Extract verified account balance / deposit evidence from Account Statement separately from required down payment from Branch Proposal / BRPD Circular. Do NOT automatically assume closing balance equals deposited down payment unless evidenced.
5. **Justification Points b & c**: Do NOT confirm "not created against fraud and forgery" or "not a willful defaulter" unless documents/branch proposal explicitly establish them. Otherwise note "Subject to branch confirmation".
6. **Previous Board Decisions**: Do NOT assume Nil unless evidenced. Flag for confirmation if unavailable.
7. **CIB Status**: Do NOT infer clean CIB when CIB report is unavailable.
8. **Audit/Compliance Status**: Leave unverified rows blank/Not Provided unless evidenced; never invent inspection dates or objections.
9. **Committees (HOIC, MEC, Investment Committee, ICCD, RMD)**: Do NOT invent recommendations or meeting dates that are not provided in the documents.
10. **Source Priority**: Official source report > Latest relevant report > Branch Proposal > Previous sanction advices > Other documents > Evidence-based interpretation.
11. **Discrepancies**: Whenever two documents disagree on a figure, date, name, or valuation, DO NOT silently pick one—record BOTH values with their source documents and dates in the \`discrepancies\` array.
12. **Other Supporting Documents**: Do NOT restrict yourself to predefined categories. Intelligently read and incorporate relevant verified facts from ALL "Other Supporting Documents" into their corresponding memo sections (legal action, audit/compliance, client particulars, licenses, credit rating, IIRR, insurance, guarantees, directors, account history, justification, narratives), cross-reference them with every other uploaded document, maintain full source traceability, and NEVER allow an additional document to silently overwrite verified primary source figures (flag conflicts in \`discrepancies\`).
${sampleTemplateSummary ? `\nActive Output Sample Template Reference (for layout context only — preserve all 26 sections & exact data mapping): ${sampleTemplateSummary}` : ''}

Previously extracted document summaries (for reference — verify against raw documents above):
${JSON.stringify(docAnalyses || [], null, 2)}

${lockedSections && lockedSections.length > 0 ? `Do not overwrite user-locked sections: ${lockedSections.join(', ')}` : ''}

Return a single valid JSON object adhering strictly to this structure (leave missing fields as empty strings "", empty arrays [], NEVER fabricate data, and use exact raw values in BDT with explicit unit field where requested):
{
  "inputMonetaryUnit": "BDT" | "Million" | "Lakh",
  "header": {
    "memoTag": "......Rescheduling",
    "agendaNo": "",
    "bodMemoNo": "2026/",
    "date": "",
    "accountName": "",
    "branchName": "",
    "reschedulingOrdinal": "1st/2nd/3rd time Rescheduling or Special Rescheduling",
    "facilityMode": "",
    "accountNo": "",
    "brpdCircularNo": "",
    "brpdCircularDate": "",
    "subsequentAmendments": "",
    "conversionMode": ""
  },
  "mainTable": {
    "mode": "",
    "limitOriginal": "",
    "limitRsd": "",
    "asOnDate": "",
    "principalOS": "",
    "principalRsd": "",
    "chargesOS": "",
    "chargesRsd": "",
    "chargedProfitOS": "",
    "chargedProfitRsd": "",
    "compensationOS": "",
    "compensationRsd": "",
    "unchargedCompensationOS": "",
    "unchargedCompensationRsd": "",
    "repaymentTillDateOS": "",
    "grandTotalOS": "",
    "grandTotalRsd": "",
    "securityMV": "",
    "securityFSV": "",
    "remarksNote": ""
  },
  "downPayment": {
    "requiredAmount": "",
    "paidAmount": "",
    "asOnDate": "",
    "accountNo": "",
    "evidenceNote": "",
    "isBalanceOnlyNotDeposited": false,
    "basisAmountForPercent": ""
  },
  "keyPoints": {
    "brpdNo": "",
    "brpdDate": "",
    "amendmentLetterNo": "",
    "amendmentDate": "",
    "narrative": ""
  },
  "justification": {
    "pointA": "",
    "pointB": "",
    "pointC": "",
    "previousBoardDecision": ""
  },
  "narratives": {
    "accountHistory": "",
    "natureOfBusiness": "",
    "sourceOfRepayment": "",
    "valuationReductionExplanation": "",
    "projectionReasonability": "",
    "clientPrayerRefDate": "",
    "clientPrayer": "",
    "branchProposalRef": "",
    "branchProposalDate": "",
    "branchRecommendation": "",
    "branchVisitReport": "",
    "iccdRecommendation": "",
    "rmdRecommendation": "",
    "imrdObservation": "",
    "investmentCommitteeRecommendation": "",
    "mecHoicDate": "",
    "mecMeetingDate": "",
    "mecRecommendation": ""
  },
  "proposalParticulars": {
    "hpsmTenureActual": "",
    "hpsmDownPaymentText": "",
    "hpsmGestationActual": "",
    "hpsmBranchTenure": "",
    "hpsmSamdTenure": "",
    "hpsmHoicTenure": "",
    "hpsmMecTenure": "",
    "hpsmBranchGestation": "",
    "hpsmSamdGestation": "",
    "hpsmHoicGestation": "",
    "hpsmMecGestation": "",
    "baimTenureActual": "",
    "baimDownPaymentText": "",
    "baimGestationActual": "",
    "baimBranchTenure": "",
    "baimSamdTenure": "",
    "baimHoicTenure": "",
    "baimMecTenure": "",
    "baimBranchGestation": "",
    "baimSamdGestation": "",
    "baimHoicGestation": "",
    "baimMecGestation": "",
    "profitServiceNote": ""
  },
  "liabilityAsOnDate": "",
  "liabilityPositions": [
    { "concernName": "", "mode": "", "limit": "", "outstanding": "", "validity": "", "overdue": "", "recovery": "", "category": "Funded" }
  ],
  "cib": {
    "reportDate": "",
    "remarks": "",
    "rows": {
      "STD": { "sibBorrower": "", "sibGuarantor": "", "otherBorrower": "", "otherGuarantor": "" },
      "SMA": { "sibBorrower": "", "sibGuarantor": "", "otherBorrower": "", "otherGuarantor": "" },
      "SS": { "sibBorrower": "", "sibGuarantor": "", "otherBorrower": "", "otherGuarantor": "" },
      "DF": { "sibBorrower": "", "sibGuarantor": "", "otherBorrower": "", "otherGuarantor": "" },
      "BL": { "sibBorrower": "", "sibGuarantor": "", "otherBorrower": "", "otherGuarantor": "" },
      "Willful Default (WD)": { "sibBorrower": "", "sibGuarantor": "", "otherBorrower": "", "otherGuarantor": "" },
      "Write-Off": { "sibBorrower": "", "sibGuarantor": "", "otherBorrower": "", "otherGuarantor": "" },
      "Non-Funded": { "sibBorrower": "", "sibGuarantor": "", "otherBorrower": "", "otherGuarantor": "" },
      "Stay Order": { "sibBorrower": "", "sibGuarantor": "", "otherBorrower": "", "otherGuarantor": "" }
    }
  },
  "legalActions": [
    { "caseType": "", "caseNo": "", "filingDate": "", "amount": "", "previousDate": "", "nextDate": "", "presentStatus": "" }
  ],
  "auditStatus": [
    { "authority": "IC & CD", "lastDate": "", "objectionStatus": "", "objections": "", "branchReply": "" },
    { "authority": "DBI, Bangladesh Bank", "lastDate": "", "objectionStatus": "", "objections": "", "branchReply": "" },
    { "authority": "DOS, Bangladesh Bank", "lastDate": "", "objectionStatus": "", "objections": "", "branchReply": "" },
    { "authority": "BFIU, Bangladesh Bank", "lastDate": "", "objectionStatus": "", "objections": "", "branchReply": "" },
    { "authority": "BRD, Bangladesh Bank", "lastDate": "", "objectionStatus": "", "objections": "", "branchReply": "" },
    { "authority": "ACC(Anti-Corruption Commission)", "lastDate": "", "objectionStatus": "", "objections": "", "branchReply": "" }
  ],
  "primarySecurity": {
    "stockDate": "",
    "stockValue": "",
    "machineryValue": "",
    "assignmentBillsValue": "",
    "marginDate": "",
    "marginValue": ""
  },
  "collateralSchedules": [
    { "label": "Schedule-01", "description": "" },
    { "label": "Schedule-02", "description": "" },
    { "label": "Schedule-03", "description": "" },
    { "label": "Schedule-04", "description": "" }
  ],
  "valuationMeta": {
    "origBranchDate": "",
    "origSurveyorDate": "",
    "presBranchDate": "",
    "presSurveyorDate": "",
    "presAvcDate": "",
    "machineryListNote": "",
    "chequesCount": ""
  },
  "valuationRows": [
    { "schedule": "Schedule-01", "origBranchMV": "", "origBranchFSV": "", "origSurveyorMV": "", "origSurveyorFSV": "", "presBranchMV": "", "presBranchFSV": "", "presSurveyorMV": "", "presSurveyorFSV": "", "presAvcMV": "", "presAvcFSV": "" },
    { "schedule": "Schedule-02", "origBranchMV": "", "origBranchFSV": "", "origSurveyorMV": "", "origSurveyorFSV": "", "presBranchMV": "", "presBranchFSV": "", "presSurveyorMV": "", "presSurveyorFSV": "", "presAvcMV": "", "presAvcFSV": "" },
    { "schedule": "Schedule-03", "origBranchMV": "", "origBranchFSV": "", "origSurveyorMV": "", "origSurveyorFSV": "", "presBranchMV": "", "presBranchFSV": "", "presSurveyorMV": "", "presSurveyorFSV": "", "presAvcMV": "", "presAvcFSV": "" },
    { "schedule": "Schedule-04", "origBranchMV": "", "origBranchFSV": "", "origSurveyorMV": "", "origSurveyorFSV": "", "presBranchMV": "", "presBranchFSV": "", "presSurveyorMV": "", "presSurveyorFSV": "", "presAvcMV": "", "presAvcFSV": "" },
    { "schedule": "Building", "origBranchMV": "", "origBranchFSV": "", "origSurveyorMV": "", "origSurveyorFSV": "", "presBranchMV": "", "presBranchFSV": "", "presSurveyorMV": "", "presSurveyorFSV": "", "presAvcMV": "", "presAvcFSV": "" },
    { "schedule": "Machinery*", "origBranchMV": "", "origBranchFSV": "", "origSurveyorMV": "", "origSurveyorFSV": "", "presBranchMV": "", "presBranchFSV": "", "presSurveyorMV": "", "presSurveyorFSV": "", "presAvcMV": "", "presAvcFSV": "" },
    { "schedule": "Other", "origBranchMV": "", "origBranchFSV": "", "origSurveyorMV": "", "origSurveyorFSV": "", "presBranchMV": "", "presBranchFSV": "", "presSurveyorMV": "", "presSurveyorFSV": "", "presAvcMV": "", "presAvcFSV": "" }
  ],
  "financials": {
    "balanceSheetDate": "",
    "auditStatus": "Audited",
    "auditFirm": "",
    "summary": [
      { "year": "", "grossSales": "", "grossProfit": "", "netProfit": "", "totalAsset": "", "totalLiabilities": "", "netWorth": "" }
    ],
    "balanceSheet": {
      "paidUpCapital": "", "revaluationReserve": "", "revaluationSurplusShare": "", "retainedEarnings": "", "netProfitDuringYear": "", "unrealizedGain": "",
      "sundryCreditors": "", "shortTermLoan": "", "longTermLoanCurrent": "", "leaseholdCurrent": "", "accruedLiabilities": "", "provisionIncomeTax": "", "wppf": "", "termLiability": "",
      "cashBankBalance": "", "accountReceivables": "", "closingStock": "", "securityDepositAdvances": "", "marketableSecurities": "", "otherReceivables": "", "advancedIncomeTax": "",
      "ppe": "", "intangibleAssets": "", "investmentShares": "", "investmentSubAssoc": "", "investmentAssoc": "", "investmentOther": "", "tradeReceivables": ""
    },
    "incomeStatementYears": ["", "", ""],
    "incomeStatement": {
      "sales": ["", "", ""], "cogs": ["", "", ""], "grossProfit": ["", "", ""],
      "adminExpenses": ["", "", ""], "sellingExpenses": ["", "", ""], "operatingProfit": ["", "", ""],
      "nonOperatingIncome": ["", "", ""], "financialCost": ["", "", ""], "otherExpenses": ["", "", ""],
      "netProfitBeforeTax": ["", "", ""], "tax": ["", "", ""], "netProfitAfterTax": ["", "", ""]
    },
    "cashFlowYears": ["", "", ""],
    "cashFlow": {
      "operating": ["", "", ""], "investing": ["", "", ""], "financing": ["", "", ""],
      "netChange": ["", "", ""], "previousCash": ["", "", ""], "closingCash": ["", "", ""]
    }
  },
  "projectedFinancials": {
    "yearsLabel": "",
    "summary": [
      { "year": "", "grossSales": "", "grossProfit": "", "netProfit": "", "totalAsset": "", "totalLiabilities": "", "netWorth": "" }
    ],
    "cashFlowYears": ["", "", ""],
    "cashFlow": {
      "netProfit": ["", "", ""], "depreciation": ["", "", ""], "changeAssets": ["", "", ""], "changeLiabilities": ["", "", ""],
      "operatingNet": ["", "", ""], "investing": ["", "", ""], "bankOverdraft": ["", "", ""],
      "directorLoan": ["", "", ""], "bankNbfiLoan": ["", "", ""], "netIncrease": ["", "", ""],
      "openingCash": ["", "", ""], "closingCash": ["", "", ""]
    },
    "existingMonthlyEmi": "",
    "proposedMonthlyEmi": ""
  },
  "sanctions": [
    { "sanction": "", "date": "", "limit": "", "remarks": "" }
  ],
  "clientParticulars": {
    "name": "", "uniqueCustomerId": "", "awcdMsdAccount": "", "businessType": "", "managementType": "",
    "clientType": "", "keyPersonPhone": "", "address": "", "officeAddress": "", "factoryAddress": "",
    "rjsc": "", "tin": "", "tradeLicense": "", "irc": "", "erc": "", "phoneFax": "",
    "envClearance": "", "bin": "", "fireLicense": "", "purposeOfInvestment": "", "limitOfInvestment": "",
    "modeOfInvestment": "", "lastVisitDate": "", "stockPosition": "", "fixedAsset": "",
    "businessNetWorth": "", "insuranceCoverage": "", "originalInvestmentDate": "", "recommendingManager": "",
    "expiryDate": "", "presentLiability": "", "classificationStatus": "", "rescheduleAmount": "",
    "downPayment": "", "typeOfRescheduling": "", "waiverCompensation": ""
  },
  "directors": [
    { "name": "", "age": "", "education": "", "designation": "", "sharePct": "", "experience": "", "netWorth": "" }
  ],
  "bankDirectorships": [
    { "directorName": "", "bankName": "", "designation": "", "sharePct": "", "numShares": "" }
  ],
  "creditRating": {
    "ratedBy": "", "dateOfRating": "", "longTerm": "", "shortTerm": "", "outlook": "", "validity": ""
  },
  "iirr": {
    "quantitativeScore": "", "qualitativeScore": "", "totalScore": "", "financialsDate": "", "analysisDate": "", "grade": ""
  },
  "dosInfo": {
    "investmentAccountType": "", "totalOutstanding": "", "overdueAmount": "", "reschedulingTimes": "",
    "extensionValidityReason": "", "requiredDownPayment": "", "recoveredDownPaymentCash": "",
    "recentCibReport": "", "complianceStatus": ""
  },
  "facilityParticulars": {
    "facility": "", "outstanding": "", "downPayment": "", "tenor": "", "gestation": "", "rateOfReturn": "", "repaymentMethod": ""
  },
  "specialTermsRate": "",
  "samdCircularDate": "",
  "traceability": [
    { "fieldPath": "mainTable.principalOS", "label": "Principal (O/S as on)", "value": "", "sourceDoc": "", "sourceField": "Princ Out", "sourceTotalType": "Grand Total", "pageRef": "", "origin": "ai_extracted", "note": "" }
  ],
  "discrepancies": [
    { "field": "", "description": "", "sourceA": "", "valueA": "", "sourceB": "", "valueB": "", "severity": "warning" }
  ],
  "missingItems": [
    { "section": "", "item": "", "requiresBranchConfirmation": true }
  ]
}`;

    const inputBlocks = buildInputBlocks(files, synthesisPrompt);

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: inputBlocks as never,
      system_instruction:
        'You are an expert banking credit analyst at Sammilito Islami Bank PLC. Return ONLY valid, well-structured JSON matching the exact schema requested. Never invent financial figures, never confuse Grand Total with Product Total, and flag every missing item or cross-document discrepancy clearly.',
      generation_config: { thinking_level: 'high' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
      },
    });

    const rawText = (interaction.output_text || '').trim();
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    let synthesized: Record<string, unknown>;
    try {
      synthesized = JSON.parse(cleaned);
    } catch {
      res.status(502).json({
        error: 'The AI returned an incomplete JSON structure. Please try synthesizing again with fewer or clearer files.',
      });
      return;
    }

    res.json({ memo: synthesized });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/memo/regenerate-section', async (req, res) => {
  try {
    const { sectionKey, sectionLabel, currentMemo, files, instruction } = req.body as {
      sectionKey: string;
      sectionLabel: string;
      currentMemo: Record<string, unknown>;
      files: Array<{
        id: string;
        name: string;
        mimeType: string;
        base64Data?: string;
        extractedText?: string;
        userCategory?: string;
      }>;
      instruction?: string;
    };

    if (!sectionKey || !sectionLabel) {
      res.status(400).json({ error: 'Section key and label are required.' });
      return;
    }

    const ai = getGeminiClient();

    const prompt = `Draft ONLY the "${sectionLabel}" section for the official Sammilito Islami Bank PLC 8-page Loan Rescheduling Memo.

Style requirements:
- Formal, objective, evidence-based banking language suitable for Head Office Investment Committee (HOIC), MEC, and Board consideration.
- Use ONLY verified facts from the provided documents and current structured memo data below.
- If supporting evidence is absent, explicitly state what requires branch confirmation rather than fabricating facts.
- Express all monetary references in Million BDT with 4 decimal places.
- Return plain prose text only (no markdown headings or code fences).

Current memo context (for consistency):
${JSON.stringify({
  header: currentMemo?.header,
  mainTable: currentMemo?.mainTable,
  downPayment: currentMemo?.downPayment,
  clientParticulars: currentMemo?.clientParticulars,
  creditRating: currentMemo?.creditRating,
  iirr: currentMemo?.iirr,
  cib: currentMemo?.cib,
}, null, 2)}

${instruction ? `Additional analyst instruction: ${instruction}` : ''}`;

    const inputBlocks = files && files.length > 0
      ? buildInputBlocks(files, prompt)
      : [{ type: 'text', text: prompt }];

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: inputBlocks as never,
      system_instruction:
        'You are a senior Bangladeshi Islamic banking credit analyst. Write concise, formal, evidence-based memo prose without inventing facts, dates, or figures.',
      generation_config: { thinking_level: 'medium' },
      store: false,
    });

    const content = interaction.output_text?.trim() || '';
    if (!content) {
      res.status(502).json({ error: 'No narrative text was generated. Please retry.' });
      return;
    }

    res.json({ sectionKey, content });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    // Prevent Vite 8's middlewareMode client from opening a failing WebSocket to port 24678
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code.replace(
          'transport.connect(createHMRHandler(handleMessage));',
          '/* HMR WebSocket disabled in middlewareMode */'
        );
        res.type('application/javascript').setHeader('Cache-Control', 'no-cache').send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Reschedule with Tuhin listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
