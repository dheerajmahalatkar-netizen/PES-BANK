import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.basename(__dirname) === 'dist' ? path.resolve(__dirname, '..') : __dirname;

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): { client?: GoogleGenAI; error?: string } {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      error:
        'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in AI Studio Secrets or your deployment environment.',
    };
  }
  return {
    client: new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    }),
  };
}

function asString(value: unknown, maxLen = 240): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function asFiniteNumber(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  if (lower.includes('429') || lower.includes('quota') || lower.includes('rate limit')) {
    return { status: 429, message: 'AI service rate limit reached. Please try again shortly.' };
  }
  if (lower.includes('api key') || lower.includes('401') || lower.includes('403') || lower.includes('permission')) {
    return { status: 403, message: 'Server Gemini API key was rejected or lacks permission.' };
  }
  if (lower.includes('json')) {
    return { status: 502, message: 'AI returned an unreadable response. Please retry the analysis.' };
  }
  return { status: 500, message: raw.slice(0, 260) || 'AI analysis request failed.' };
}

function parseJsonResponse<T>(text: string | undefined): T {
  const cleaned = (text || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) {
    throw new Error('Empty JSON output from AI model.');
  }
  return JSON.parse(cleaned) as T;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
});

interface RiskAnalysisOutput {
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  riskScore: number;
  summary: string;
  redFlags: string[];
  complianceChecks: string[];
  recommendation: 'APPROVE' | 'HOLD_FOR_REVIEW' | 'REJECT';
  recommendedAction: string;
}

app.post('/api/ai/risk-analysis', async (req: Request, res: Response) => {
  const { client, error } = getGeminiClient();
  if (!client) {
    res.status(500).json({ error });
    return;
  }

  const body = req.body as Record<string, unknown> | undefined;
  const approval = body?.approval as Record<string, unknown> | undefined;
  const sourceAccount = body?.sourceAccount as Record<string, unknown> | undefined;
  const rawTxs = Array.isArray(body?.recentTransactions) ? body.recentTransactions : [];
  const rawAlerts = Array.isArray(body?.openAlerts) ? body.openAlerts : [];

  if (!approval || !sourceAccount) {
    res.status(400).json({ error: 'Missing required approval or sourceAccount payload.' });
    return;
  }

  const amount = asFiniteNumber(approval.amount, -1);
  if (amount <= 0) {
    res.status(400).json({ error: 'Transfer amount must be a positive number.' });
    return;
  }

  const sanitizedPayload = {
    transfer: {
      refId: asString(approval.refId, 40),
      channel: asString(approval.channel, 20),
      amountInr: amount,
      beneficiaryName: asString(approval.beneficiaryName, 120),
      beneficiaryAccount: asString(approval.beneficiaryAccount, 40),
      beneficiaryIfsc: asString(approval.beneficiaryIfsc, 20),
      purpose: asString(approval.purpose, 200),
      makerName: asString(approval.makerName, 80),
      makerRole: asString(approval.makerRole, 40),
      createdAt: asString(approval.createdAt, 40),
    },
    sourceAccount: {
      accountNumber: asString(sourceAccount.accountNumber, 40),
      customerName: asString(sourceAccount.customerName, 120),
      accountType: asString(sourceAccount.accountType, 20),
      balanceInr: asFiniteNumber(sourceAccount.balance, 0),
      kycStatus: asString(sourceAccount.kycStatus, 20),
      frozen: Boolean(sourceAccount.frozen),
      openedAt: asString(sourceAccount.openedAt, 40),
    },
    recentTransactions: rawTxs.slice(0, 12).map((item) => {
      const tx = item as Record<string, unknown>;
      return {
        channel: asString(tx.channel, 24),
        type: asString(tx.type, 10),
        amountInr: asFiniteNumber(tx.amount, 0),
        counterpartyName: asString(tx.counterpartyName, 100),
        purpose: asString(tx.purpose, 120),
        status: asString(tx.status, 24),
        createdAt: asString(tx.createdAt, 40),
      };
    }),
    openComplianceAlerts: rawAlerts.slice(0, 8).map((item) => {
      const al = item as Record<string, unknown>;
      return {
        category: asString(al.category, 32),
        severity: asString(al.severity, 16),
        summary: asString(al.summary, 180),
      };
    }),
  };

  try {
    const interaction = await client.interactions.create({
      model: MODEL_NAME,
      store: false,
      system_instruction:
        'You are a senior banking AML, fraud, and Maker-Checker risk officer at PES BANK (Indian commercial bank using INR). Evaluate pending high-value outbound transfers rigorously using KYC status, ratio of transfer amount to balance, payment channel appropriateness (RTGS >= 2,00,000, IMPS <= 5,00,000), velocity, counterparty patterns, purpose clarity, and open compliance alerts. Return concise, decisive, grounded JSON strictly matching the schema. Do not invent facts outside the provided data.',
      input: `Analyze this pending Maker-Checker transfer for AML, operational, and fraud risk:\n${JSON.stringify(sanitizedPayload)}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            riskLevel: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] },
            riskScore: { type: 'integer', minimum: 0, maximum: 100 },
            summary: { type: 'string' },
            redFlags: { type: 'array', items: { type: 'string' } },
            complianceChecks: { type: 'array', items: { type: 'string' } },
            recommendation: { type: 'string', enum: ['APPROVE', 'HOLD_FOR_REVIEW', 'REJECT'] },
            recommendedAction: { type: 'string' },
          },
          required: [
            'riskLevel',
            'riskScore',
            'summary',
            'redFlags',
            'complianceChecks',
            'recommendation',
            'recommendedAction',
          ],
        },
      },
    });

    const parsed = parseJsonResponse<RiskAnalysisOutput>(interaction.output_text);
    res.json(parsed);
  } catch (err) {
    const mapped = mapGeminiError(err);
    console.error('[AI risk-analysis]', mapped.message);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

interface CreditAssessmentOutput {
  decision: 'APPROVE' | 'APPROVE_WITH_CONDITIONS' | 'DECLINE';
  eligibilityScore: number;
  dtiAssessment: string;
  suggestedRate: number;
  suggestedTenureMonths: number;
  keyStrengths: string[];
  riskFactors: string[];
  underwritingMemo: string;
}

app.post('/api/ai/credit-assessment', async (req: Request, res: Response) => {
  const { client, error } = getGeminiClient();
  if (!client) {
    res.status(500).json({ error });
    return;
  }

  const body = req.body as Record<string, unknown> | undefined;
  const borrower = body?.borrower as Record<string, unknown> | undefined;
  const proposedLoan = body?.proposedLoan as Record<string, unknown> | undefined;
  const rawLoans = Array.isArray(body?.existingLoans) ? body.existingLoans : [];
  const rawTxs = Array.isArray(body?.recentTransactions) ? body.recentTransactions : [];

  if (!borrower || !proposedLoan) {
    res.status(400).json({ error: 'Missing required borrower or proposedLoan payload.' });
    return;
  }

  const principal = asFiniteNumber(proposedLoan.principal, -1);
  const annualRate = asFiniteNumber(proposedLoan.annualRate, -1);
  const tenureMonths = asFiniteNumber(proposedLoan.tenureMonths, -1);
  if (principal < 1000 || annualRate <= 0 || tenureMonths < 1) {
    res.status(400).json({ error: 'Invalid proposed loan parameters.' });
    return;
  }

  const sanitizedPayload = {
    borrower: {
      customerName: asString(borrower.customerName, 120),
      accountType: asString(borrower.accountType, 20),
      balanceInr: asFiniteNumber(borrower.balance, 0),
      kycStatus: asString(borrower.kycStatus, 20),
      frozen: Boolean(borrower.frozen),
      openedAt: asString(borrower.openedAt, 40),
    },
    proposedLoan: {
      productName: asString(proposedLoan.productName, 100),
      principalInr: principal,
      annualRatePercent: annualRate,
      tenureMonths: Math.round(tenureMonths),
      monthlyEmiInr: asFiniteNumber(proposedLoan.monthlyEmi, 0),
      creditScore: Math.round(asFiniteNumber(proposedLoan.creditScore, 700)),
    },
    existingLoans: rawLoans.slice(0, 10).map((item) => {
      const l = item as Record<string, unknown>;
      return {
        productName: asString(l.productName, 100),
        principalInr: asFiniteNumber(l.principal, 0),
        outstandingBalanceInr: asFiniteNumber(l.outstandingBalance, 0),
        emiAmountInr: asFiniteNumber(l.emiAmount, 0),
        status: asString(l.status, 20),
      };
    }),
    recentTransactions: rawTxs.slice(0, 12).map((item) => {
      const tx = item as Record<string, unknown>;
      return {
        channel: asString(tx.channel, 24),
        type: asString(tx.type, 10),
        amountInr: asFiniteNumber(tx.amount, 0),
        purpose: asString(tx.purpose, 120),
      };
    }),
  };

  try {
    const interaction = await client.interactions.create({
      model: MODEL_NAME,
      store: false,
      system_instruction:
        'You are a Chief Credit Underwriter at PES BANK (Indian commercial bank using INR). Evaluate loan applications using CIBIL score, existing loan obligations, overdue history, KYC status, account liquidity/balance buffer, cash flow credits vs debits, and proposed EMI burden. Return realistic Indian commercial banking terms (annual interest rate between 7.5% and 18%, tenure between 6 and 240 months). Return concise, grounded JSON strictly matching the schema.',
      input: `Underwrite this loan application and provide a structured credit memo:\n${JSON.stringify(sanitizedPayload)}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            decision: {
              type: 'string',
              enum: ['APPROVE', 'APPROVE_WITH_CONDITIONS', 'DECLINE'],
            },
            eligibilityScore: { type: 'integer', minimum: 0, maximum: 100 },
            dtiAssessment: { type: 'string' },
            suggestedRate: { type: 'number', minimum: 6, maximum: 24 },
            suggestedTenureMonths: { type: 'integer', minimum: 3, maximum: 240 },
            keyStrengths: { type: 'array', items: { type: 'string' } },
            riskFactors: { type: 'array', items: { type: 'string' } },
            underwritingMemo: { type: 'string' },
          },
          required: [
            'decision',
            'eligibilityScore',
            'dtiAssessment',
            'suggestedRate',
            'suggestedTenureMonths',
            'keyStrengths',
            'riskFactors',
            'underwritingMemo',
          ],
        },
      },
    });

    const parsed = parseJsonResponse<CreditAssessmentOutput>(interaction.output_text);
    res.json(parsed);
  } catch (err) {
    const mapped = mapGeminiError(err);
    console.error('[AI credit-assessment]', mapped.message);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// Unknown API routes return clean JSON 404
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(projectRoot, 'dist');
    const indexHtml = path.resolve(distDir, 'index.html');

    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
    }

    app.get(/^(?!\/api).*/, (_req: Request, res: Response) => {
      if (indexHtml.startsWith(distDir + path.sep) && fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(503).send('Production build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PES BANK CBS server running on http://localhost:${PORT} (${isProd ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
