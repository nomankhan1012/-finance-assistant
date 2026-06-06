export interface JwtPayload {
  userId: string;
  email: string;
}

export interface AuthenticatedRequest extends Express.Request {
  user?: JwtPayload;
}

export interface TransactionImportResult {
  imported: number;
  skipped: number;
  errors: Array<{ row: number; reason: string }>;
}

export interface SpendingSummary {
  totalSpending: number;
  monthlySpending: number;
  categoryBreakdown: Array<{ category: string; amount: number }>;
  recentTransactions: Array<{
    id: string;
    merchant: string;
    category: string;
    amount: number;
    transactionDate: string;
  }>;
}

export interface BudgetStatus {
  id: string;
  category: string;
  monthlyLimit: number;
  currentSpending: number;
  remaining: number;
  percentUsed: number;
}

export interface ChatIntent {
  intent: string;
  parameters: Record<string, unknown>;
  confidence: number;
}

export interface ReceiptData {
  merchant: string;
  amount: number;
  date: string;
  items: Array<{ name: string; quantity: number; price: number }>;
  confidenceScore: number;
}

export type SubscriptionInfo = {
  merchant: string;
  averageAmount: number;
  frequency: string;
  lastCharge: string;
  occurrences: number;
};
