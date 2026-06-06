import { GoogleGenerativeAI } from '@google/generative-ai';
import { config } from '../config';
import { Transaction, Budget, Memory, ChatMessage } from '../models';
import { TransactionService } from '../services/transactionService';
import { BudgetService } from '../services/budgetService';
import { Op, fn, col, literal } from 'sequelize';

const genAI = new GoogleGenerativeAI(config.openai.apiKey);

type Intent =
  | 'spending_query'
  | 'budget_check'
  | 'subscription_check'
  | 'anomaly_detection'
  | 'time_comparison'
  | 'summary'
  | 'suggestion'
  | 'memory_update'
  | 'receipt_scan'
  | 'general'
  | 'greeting';

interface ClassifiedIntent {
  intent: Intent;
  parameters: {
    category?: string;
    merchant?: string;
    timeRange?: string;
    startDate?: string;
    endDate?: string;
    memoryKey?: string;
    memoryValue?: string;
    budgetCategory?: string;
  };
  confidence: number;
}

async function classifyIntent(
  userMessage: string,
  memories: Array<{ key: string; value: string }>
): Promise<ClassifiedIntent> {
  const memoryContext = memories.length > 0
    ? `\nUser preferences: ${memories.map(m => `${m.key}: ${m.value}`).join(', ')}`
    : '';

  const model = genAI.getGenerativeModel({ 
    model: 'gemini-1.5-flash',
    generationConfig: {
      temperature: 0,
      responseMimeType: 'application/json',
    }
  });

  const prompt = `Classify this user message for a finance assistant. Return JSON only.

Available intents: spending_query, budget_check, subscription_check, anomaly_detection, time_comparison, summary, suggestion, memory_update, general, greeting
${memoryContext}

Format: {"intent": string, "parameters": {category?, merchant?, timeRange?, budgetCategory?}, "confidence": 0-1}

User: ${userMessage}`;

  try {
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    const parsed = JSON.parse(text);
    return {
      intent: parsed.intent || 'general',
      parameters: parsed.parameters || {},
      confidence: parsed.confidence || 0.5,
    };
  } catch {
    return { intent: 'general', parameters: {}, confidence: 0.3 };
  }
}

async function retrieveData(
  userId: string,
  classified: ClassifiedIntent
): Promise<{ data: any; context: string }> {
  const { intent, parameters } = classified;
  const dateRange = getDateRange(parameters.timeRange || 'month');
  const where: any = {
    userId,
    transactionDate: { [Op.gte]: dateRange.start },
  };

  switch (intent) {
    case 'spending_query': {
      if (parameters.category) where.category = parameters.category.toLowerCase();
      if (parameters.merchant) where.merchant = { [Op.iLike]: `%${parameters.merchant}%` };

      const [total, breakdown] = await Promise.all([
        Transaction.findOne({
          where,
          attributes: [[fn('COALESCE', fn('SUM', col('amount')), 0), 'total'], [fn('COUNT', col('id')), 'count']],
          raw: true,
        }),
        Transaction.findAll({
          where,
          attributes: ['category', [fn('SUM', col('amount')), 'amount']],
          group: ['category'],
          order: [[literal('amount'), 'DESC']],
          limit: 10,
          raw: true,
        }),
      ]);

      return {
        data: { total, breakdown },
        context: `Total: $${(total as any)?.total || 0}, ${(total as any)?.count || 0} transactions`,
      };
    }

    case 'budget_check': {
      const budgetStatus = await BudgetService.getStatus(userId);
      return {
        data: budgetStatus,
        context: `Budgets: ${budgetStatus.map(b => `${b.category}: $${b.currentSpending}/$${b.monthlyLimit}`).join('; ')}`,
      };
    }

    case 'subscription_check': {
      const subscriptions = await TransactionService.detectSubscriptions(userId);
      return {
        data: subscriptions,
        context: `${subscriptions.length} recurring charges found`,
      };
    }

    case 'summary': {
      const summary = await TransactionService.getSpendingSummary(userId);
      return {
        data: summary,
        context: `Monthly: $${summary.monthlySpending.toFixed(2)}`,
      };
    }

    default: {
      const summary = await TransactionService.getSpendingSummary(userId);
      return { data: summary, context: `Monthly spending: $${summary.monthlySpending.toFixed(2)}` };
    }
  }
}

async function generateResponse(
  userMessage: string,
  classified: ClassifiedIntent,
  retrievedData: { data: any; context: string },
  memories: Array<{ key: string; value: string }>,
  chatHistory: Array<{ role: string; content: string }>
): Promise<string> {
  if (classified.intent === 'greeting') {
    return "Hey! 👋 I'm your personal finance assistant. Ask me about your spending!";
  }

  const modelName = ['summary', 'suggestion'].includes(classified.intent) ? 'gemini-1.5-pro' : 'gemini-1.5-flash';
  const model = genAI.getGenerativeModel({ model: modelName });

  const prompt = `You are a friendly finance assistant. Answer based on this data:

${retrievedData.context}

Data: ${JSON.stringify(retrievedData.data).substring(0, 2000)}

Chat history:
${chatHistory.slice(-4).map(m => `${m.role}: ${m.content}`).join('\n')}

User: ${userMessage}

Be concise, use $ formatting, be helpful.`;

  const result = await model.generateContent(prompt);
  return result.response.text();
}

function getDateRange(timeRange: string): { start: string; end?: string } {
  const now = new Date();
  switch (timeRange) {
    case 'week':
      const weekAgo = new Date(now);
      weekAgo.setDate(weekAgo.getDate() - 7);
      return { start: weekAgo.toISOString().split('T')[0] };
    case 'month':
      return { start: new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0] };
    default:
      return { start: '2000-01-01' };
  }
}

export async function extractReceiptData(imageBase64: string): Promise<{
  merchant: string;
  amount: number;
  date: string;
  items: Array<{ name: string; quantity: number; price: number }>;
  confidenceScore: number;
}> {
  const model = genAI.getGenerativeModel({ 
    model: 'gemini-1.5-flash',
    generationConfig: { responseMimeType: 'application/json' }
  });

  const prompt = `Extract receipt data. Return JSON: {"merchant": string, "amount": number, "date": "YYYY-MM-DD", "items": [], "confidenceScore": 0-1}`;

  try {
    const result = await model.generateContent([
      prompt,
      {
        inlineData: {
          data: imageBase64,
          mimeType: 'image/jpeg'
        }
      }
    ]);
    
    const parsed = JSON.parse(result.response.text());
    return {
      merchant: parsed.merchant || 'Unknown',
      amount: parseFloat(parsed.amount) || 0,
      date: parsed.date || new Date().toISOString().split('T')[0],
      items: parsed.items || [],
      confidenceScore: parsed.confidenceScore || 0.5,
    };
  } catch {
    return {
      merchant: 'Unknown',
      amount: 0,
      date: new Date().toISOString().split('T')[0],
      items: [],
      confidenceScore: 0.1,
    };
  }
}

export async function handleChat(
  userId: string,
  sessionId: string,
  userMessage: string
): Promise<{ response: string; intent: string }> {
  const memories = await Memory.findAll({
    where: { userId },
    attributes: ['key', 'value'],
    raw: true,
  });

  const chatHistory = await ChatMessage.findAll({
    where: { userId, sessionId },
    order: [['createdAt', 'ASC']],
    limit: 10,
    attributes: ['role', 'content'],
    raw: true,
  });

  const classified = await classifyIntent(userMessage, memories);
  const retrievedData = await retrieveData(userId, classified);
  const response = await generateResponse(userMessage, classified, retrievedData, memories, chatHistory);

  await ChatMessage.bulkCreate([
    { userId, sessionId, role: 'user', content: userMessage },
    { userId, sessionId, role: 'assistant', content: response, metadata: { intent: classified.intent } },
  ]);

  return { response, intent: classified.intent };
}
