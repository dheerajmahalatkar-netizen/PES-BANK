import {
  CbsTransaction,
  ComplianceAlert,
  CustomerAccount,
  LoanRecord,
  MakerCheckerRequest,
} from './cbsTypes';

export interface AiRiskAnalysisResult {
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  riskScore: number;
  summary: string;
  redFlags: string[];
  complianceChecks: string[];
  recommendation: 'APPROVE' | 'HOLD_FOR_REVIEW' | 'REJECT';
  recommendedAction: string;
}

export interface AiCreditAssessmentResult {
  decision: 'APPROVE' | 'APPROVE_WITH_CONDITIONS' | 'DECLINE';
  eligibilityScore: number;
  dtiAssessment: string;
  suggestedRate: number;
  suggestedTenureMonths: number;
  keyStrengths: string[];
  riskFactors: string[];
  underwritingMemo: string;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const text = await response.text();
  let parsed: Record<string, unknown> | null = null;
  if (text) {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      throw new Error(
        response.ok
          ? 'Received an invalid response from the AI server.'
          : `Request failed (HTTP ${response.status}).`
      );
    }
  }

  if (!response.ok) {
    const serverMessage =
      parsed && typeof parsed.error === 'string' && parsed.error.trim()
        ? parsed.error
        : `AI request failed (HTTP ${response.status}).`;
    throw new Error(serverMessage);
  }

  if (!parsed) {
    throw new Error('AI server returned an empty response.');
  }

  return parsed as unknown as T;
}

export function requestTransferRiskAnalysis(params: {
  approval: MakerCheckerRequest;
  sourceAccount: CustomerAccount;
  recentTransactions: CbsTransaction[];
  openAlerts: ComplianceAlert[];
}): Promise<AiRiskAnalysisResult> {
  return postJson<AiRiskAnalysisResult>('/api/ai/risk-analysis', params);
}

export function requestCreditAssessment(params: {
  borrower: CustomerAccount;
  proposedLoan: {
    productName: string;
    principal: number;
    annualRate: number;
    tenureMonths: number;
    monthlyEmi: number;
    creditScore: number;
  };
  existingLoans: LoanRecord[];
  recentTransactions: CbsTransaction[];
}): Promise<AiCreditAssessmentResult> {
  return postJson<AiCreditAssessmentResult>('/api/ai/credit-assessment', params);
}
