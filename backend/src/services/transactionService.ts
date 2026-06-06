import { parse } from 'csv-parse';
import crypto from 'crypto';
import { Readable } from 'stream';
import { Transaction } from '../models';
import { TransactionImportResult } from '../types';
import { invalidateCache } from '../config/redis';

// Common date formats to try
const DATE_FORMATS = [
  /^\d{4}-\d{2}-\d{2}$/,           // 2024-01-15
  /^\d{2}\/\d{2}\/\d{4}$/,         // 01/15/2024
  /^\d{2}-\d{2}-\d{4}$/,           // 01-15-2024
  /^\d{1,2}\/\d{1,2}\/\d{2,4}$/,   // 1/5/24
];

function parseDate(dateStr: string): string | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  
  const trimmed = dateStr.trim();
  
  // Try ISO format first
  const isoDate = new Date(trimmed);
  if (!isNaN(isoDate.getTime())) {
    return isoDate.toISOString().split('T')[0];
  }
  
  // Try MM/DD/YYYY
  const mdyMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (mdyMatch) {
    const year = mdyMatch[3].length === 2 ? `20${mdyMatch[3]}` : mdyMatch[3];
    const month = mdyMatch[1].padStart(2, '0');
    const day = mdyMatch[2].padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  return null;
}

function parseAmount(amountStr: string): number | null {
  if (!amountStr || typeof amountStr !== 'string') return null;
  // Remove currency symbols, commas, whitespace
  const cleaned = amountStr.replace(/[$€£¥,\s]/g, '').trim();
  const amount = parseFloat(cleaned);
  return isNaN(amount) ? null : Math.abs(amount);
}

function normalizeCategory(category: string): string {
  if (!category || typeof category !== 'string') return 'uncategorized';
  return category.trim().toLowerCase().replace(/\s+/g, '_');
}

function generateDeduplicationHash(userId: string, merchant: string, amount: number, date: string): string {
  const data = `${userId}:${merchant.toLowerCase().trim()}:${amount}:${date}`;
  return crypto.createHash('sha256').update(data).digest('hex');
}

/**
 * Detect column mapping from CSV headers.
 * Handles various common header names.
 */
function detectColumnMapping(headers: string[]): Record<string, number> {
  const mapping: Record<string, number> = {};
  const lowerHeaders = headers.map(h => h.toLowerCase().trim());

  // Date column
  const dateIdx = lowerHeaders.findIndex(h => 
    ['date', 'transaction_date', 'transactiondate', 'trans_date', 'posted_date'].includes(h)
  );
  if (dateIdx >= 0) mapping.date = dateIdx;

  // Merchant column
  const merchantIdx = lowerHeaders.findIndex(h => 
    ['merchant', 'description', 'name', 'merchant_name', 'payee', 'vendor'].includes(h)
  );
  if (merchantIdx >= 0) mapping.merchant = merchantIdx;

  // Amount column
  const amountIdx = lowerHeaders.findIndex(h => 
    ['amount', 'total', 'transaction_amount', 'value', 'debit'].includes(h)
  );
  if (amountIdx >= 0) mapping.amount = amountIdx;

  // Category column
  const categoryIdx = lowerHeaders.findIndex(h => 
    ['category', 'type', 'transaction_type', 'expense_type'].includes(h)
  );
  if (categoryIdx >= 0) mapping.category = categoryIdx;

  // Description column  
  const descIdx = lowerHeaders.findIndex(h => 
    ['description', 'memo', 'notes', 'details'].includes(h)
  );
  if (descIdx >= 0 && descIdx !== merchantIdx) mapping.description = descIdx;

  return mapping;
}

export class TransactionService {
  /**
   * Import transactions from CSV buffer.
   * Handles duplicates, validation errors, and bad formatting.
   */
  static async importCsv(
    userId: string,
    fileBuffer: Buffer
  ): Promise<TransactionImportResult> {
    const result: TransactionImportResult = {
      imported: 0,
      skipped: 0,
      errors: [],
    };

    return new Promise((resolve, reject) => {
      const records: any[] = [];
      let headers: string[] = [];
      let columnMapping: Record<string, number> = {};
      let rowIndex = 0;

      const parser = parse({
        trim: true,
        skip_empty_lines: true,
        relax_column_count: true,
      });

      parser.on('data', (row: string[]) => {
        rowIndex++;
        
        // First row = headers
        if (rowIndex === 1) {
          headers = row;
          columnMapping = detectColumnMapping(headers);
          
          // Validate we have minimum required columns
          if (!('date' in columnMapping) || !('merchant' in columnMapping) || !('amount' in columnMapping)) {
            // Try positional fallback: assume date, merchant, amount, category
            columnMapping = { date: 0, merchant: 1, amount: 2, category: 3 };
          }
          return;
        }

        try {
          const dateStr = row[columnMapping.date];
          const merchantStr = row[columnMapping.merchant];
          const amountStr = row[columnMapping.amount];
          const categoryStr = columnMapping.category !== undefined ? row[columnMapping.category] : '';
          const descriptionStr = columnMapping.description !== undefined ? row[columnMapping.description] : '';

          const date = parseDate(dateStr);
          const amount = parseAmount(amountStr);
          const merchant = merchantStr?.trim();

          if (!date) {
            result.errors.push({ row: rowIndex, reason: `Invalid date: "${dateStr}"` });
            return;
          }
          if (amount === null) {
            result.errors.push({ row: rowIndex, reason: `Invalid amount: "${amountStr}"` });
            return;
          }
          if (!merchant) {
            result.errors.push({ row: rowIndex, reason: 'Missing merchant name' });
            return;
          }

          const deduplicationHash = generateDeduplicationHash(userId, merchant, amount, date);

          records.push({
            userId,
            merchant,
            category: normalizeCategory(categoryStr),
            amount,
            transactionDate: date,
            description: descriptionStr?.trim() || '',
            source: 'csv_import',
            deduplicationHash,
          });
        } catch (err) {
          result.errors.push({ row: rowIndex, reason: 'Failed to parse row' });
        }
      });

      parser.on('end', async () => {
        try {
          if (records.length === 0) {
            resolve(result);
            return;
          }

          // Bulk insert with ignoreDuplicates for deduplication
          const created = await Transaction.bulkCreate(records, {
            ignoreDuplicates: true,
            returning: true,
          });

          result.imported = created.length;
          result.skipped = records.length - created.length;

          // Invalidate user's cached data
          await invalidateCache(`user:${userId}:*`);

          resolve(result);
        } catch (err) {
          reject(err);
        }
      });

      parser.on('error', (err: Error) => {
        reject(new Error(`CSV parsing error: ${err.message}`));
      });

      // Feed the buffer to the parser
      const readable = Readable.from(fileBuffer);
      readable.pipe(parser);
    });
  }

  /**
   * Get paginated transactions for a user.
   */
  static async getTransactions(
    userId: string,
    options: {
      page?: number;
      limit?: number;
      category?: string;
      startDate?: string;
      endDate?: string;
      search?: string;
      sortBy?: string;
      sortOrder?: 'ASC' | 'DESC';
    }
  ) {
    const {
      page = 1,
      limit = 50,
      category,
      startDate,
      endDate,
      search,
      sortBy = 'transactionDate',
      sortOrder = 'DESC',
    } = options;

    const where: any = { userId };

    if (category) {
      where.category = category;
    }
    if (startDate || endDate) {
      const { Op } = require('sequelize');
      where.transactionDate = {};
      if (startDate) where.transactionDate[Op.gte] = startDate;
      if (endDate) where.transactionDate[Op.lte] = endDate;
    }
    if (search) {
      const { Op } = require('sequelize');
      where[Op.or] = [
        { merchant: { [Op.iLike]: `%${search}%` } },
        { description: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const offset = (page - 1) * limit;

    const { count, rows } = await Transaction.findAndCountAll({
      where,
      order: [[sortBy, sortOrder]],
      limit: Math.min(limit, 100), // Cap at 100
      offset,
    });

    return {
      transactions: rows,
      pagination: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit),
      },
    };
  }

  /**
   * Get spending summary with Redis caching.
   */
  static async getSpendingSummary(userId: string) {
    const { Op, fn, col, literal } = require('sequelize');
    const { getCachedOrFetch } = require('../config/redis');
    
    return getCachedOrFetch(`user:${userId}:spending_summary`, 300, async () => {
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const startOfMonthStr = startOfMonth.toISOString().split('T')[0];

      // Total spending all time
      const totalResult = await Transaction.findOne({
        where: { userId },
        attributes: [[fn('COALESCE', fn('SUM', col('amount')), 0), 'total']],
        raw: true,
      }) as any;

      // Monthly spending
      const monthlyResult = await Transaction.findOne({
        where: {
          userId,
          transactionDate: { [Op.gte]: startOfMonthStr },
        },
        attributes: [[fn('COALESCE', fn('SUM', col('amount')), 0), 'total']],
        raw: true,
      }) as any;

      // Category breakdown for current month
      const categoryBreakdown = await Transaction.findAll({
        where: {
          userId,
          transactionDate: { [Op.gte]: startOfMonthStr },
        },
        attributes: [
          'category',
          [fn('SUM', col('amount')), 'amount'],
          [fn('COUNT', col('id')), 'count'],
        ],
        group: ['category'],
        order: [[literal('amount'), 'DESC']],
        raw: true,
      });

      // Recent transactions (last 10)
      const recentTransactions = await Transaction.findAll({
        where: { userId },
        order: [['transactionDate', 'DESC']],
        limit: 10,
        raw: true,
      });

      // Monthly trend (last 6 months)
      const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
      const monthlyTrend = await Transaction.findAll({
        where: {
          userId,
          transactionDate: { [Op.gte]: sixMonthsAgo.toISOString().split('T')[0] },
        },
        attributes: [
          [fn('DATE_TRUNC', 'month', col('transaction_date')), 'month'],
          [fn('SUM', col('amount')), 'amount'],
        ],
        group: [literal("DATE_TRUNC('month', transaction_date)")],
        order: [[literal("DATE_TRUNC('month', transaction_date)"), 'ASC']],
        raw: true,
      });

      return {
        totalSpending: parseFloat(totalResult?.total || '0'),
        monthlySpending: parseFloat(monthlyResult?.total || '0'),
        categoryBreakdown: categoryBreakdown.map((c: any) => ({
          category: c.category,
          amount: parseFloat(c.amount),
          count: parseInt(c.count),
        })),
        recentTransactions,
        monthlyTrend: monthlyTrend.map((m: any) => ({
          month: m.month,
          amount: parseFloat(m.amount),
        })),
      };
    });
  }

  /**
   * Detect recurring subscriptions by finding merchants with regular, similar-amount charges.
   */
  static async detectSubscriptions(userId: string) {
    const { fn, col, literal, Op } = require('sequelize');
    const { getCachedOrFetch } = require('../config/redis');

    return getCachedOrFetch(`user:${userId}:subscriptions`, 600, async () => {
      // Find merchants with 2+ transactions of similar amounts
      const recurring = await Transaction.findAll({
        where: { userId },
        attributes: [
          'merchant',
          [fn('COUNT', col('id')), 'occurrences'],
          [fn('AVG', col('amount')), 'avg_amount'],
          [fn('STDDEV', col('amount')), 'stddev_amount'],
          [fn('MAX', col('transaction_date')), 'last_charge'],
          [fn('MIN', col('transaction_date')), 'first_charge'],
        ],
        group: ['merchant'],
        having: literal('COUNT(id) >= 2 AND (STDDEV(amount) IS NULL OR STDDEV(amount) / NULLIF(AVG(amount), 0) < 0.1)'),
        order: [[literal('occurrences'), 'DESC']],
        raw: true,
      }) as any[];

      return recurring.map((r: any) => ({
        merchant: r.merchant,
        averageAmount: parseFloat(parseFloat(r.avg_amount).toFixed(2)),
        frequency: r.occurrences >= 10 ? 'weekly' : r.occurrences >= 3 ? 'monthly' : 'recurring',
        lastCharge: r.last_charge,
        firstCharge: r.first_charge,
        occurrences: parseInt(r.occurrences),
      }));
    });
  }

  /**
   * Detect anomalous transactions using z-score method.
   */
  static async detectAnomalies(userId: string) {
    const { fn, col, literal, Op } = require('sequelize');

    // Get user's spending statistics per category
    const stats = await Transaction.findAll({
      where: { userId },
      attributes: [
        'category',
        [fn('AVG', col('amount')), 'avg_amount'],
        [fn('STDDEV', col('amount')), 'stddev_amount'],
      ],
      group: ['category'],
      raw: true,
    }) as any[];

    const statsMap = new Map(stats.map((s: any) => [
      s.category,
      { avg: parseFloat(s.avg_amount), stddev: parseFloat(s.stddev_amount || '0') }
    ]));

    // Get recent transactions (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentTxns = await Transaction.findAll({
      where: {
        userId,
        transactionDate: { [Op.gte]: thirtyDaysAgo.toISOString().split('T')[0] },
      },
      order: [['amount', 'DESC']],
      raw: true,
    });

    // Flag transactions with z-score > 2
    const anomalies = recentTxns.filter((txn: any) => {
      const catStats = statsMap.get(txn.category);
      if (!catStats || catStats.stddev === 0) return false;
      const zScore = Math.abs((parseFloat(txn.amount) - catStats.avg) / catStats.stddev);
      return zScore > 2;
    }).map((txn: any) => {
      const catStats = statsMap.get(txn.category)!;
      return {
        ...txn,
        averageForCategory: parseFloat(catStats.avg.toFixed(2)),
        deviation: parseFloat((parseFloat(txn.amount) - catStats.avg).toFixed(2)),
      };
    });

    return anomalies.slice(0, 10); // Top 10 anomalies
  }
}
