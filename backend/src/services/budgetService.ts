import { Budget, Transaction } from '../models';
import { BudgetStatus } from '../types';
import { invalidateCache, getCachedOrFetch } from '../config/redis';
import { Op, fn, col } from 'sequelize';

export class BudgetService {
  /**
   * Create a new budget for a category.
   */
  static async create(userId: string, category: string, monthlyLimit: number) {
    const existing = await Budget.findOne({
      where: { userId, category: category.toLowerCase().trim() },
    });

    if (existing) {
      throw new Error(`Budget for "${category}" already exists.`);
    }

    const budget = await Budget.create({
      userId,
      category: category.toLowerCase().trim(),
      monthlyLimit,
    });

    await invalidateCache(`user:${userId}:budget*`);
    return budget;
  }

  /**
   * Get all budgets for a user.
   */
  static async getAll(userId: string) {
    return Budget.findAll({
      where: { userId },
      order: [['category', 'ASC']],
    });
  }

  /**
   * Update a budget.
   */
  static async update(userId: string, budgetId: string, updates: { category?: string; monthlyLimit?: number }) {
    const budget = await Budget.findOne({
      where: { id: budgetId, userId },
    });

    if (!budget) {
      throw new Error('Budget not found.');
    }

    if (updates.category) budget.category = updates.category.toLowerCase().trim();
    if (updates.monthlyLimit !== undefined) budget.monthlyLimit = updates.monthlyLimit;

    await budget.save();
    await invalidateCache(`user:${userId}:budget*`);
    return budget;
  }

  /**
   * Delete a budget.
   */
  static async delete(userId: string, budgetId: string) {
    const deleted = await Budget.destroy({
      where: { id: budgetId, userId },
    });

    if (!deleted) {
      throw new Error('Budget not found.');
    }

    await invalidateCache(`user:${userId}:budget*`);
  }

  /**
   * Get budget status with current spending for all budgets.
   */
  static async getStatus(userId: string): Promise<BudgetStatus[]> {
    return getCachedOrFetch(`user:${userId}:budget_status`, 300, async () => {
      const budgets = await Budget.findAll({
        where: { userId },
        raw: true,
      });

      if (budgets.length === 0) return [];

      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
        .toISOString().split('T')[0];

      // Get spending per category for current month
      const spending = await Transaction.findAll({
        where: {
          userId,
          transactionDate: { [Op.gte]: startOfMonth },
          category: { [Op.in]: budgets.map((b: any) => b.category) },
        },
        attributes: [
          'category',
          [fn('COALESCE', fn('SUM', col('amount')), 0), 'total'],
        ],
        group: ['category'],
        raw: true,
      }) as any[];

      const spendingMap = new Map(
        spending.map((s: any) => [s.category, parseFloat(s.total)])
      );

      return budgets.map((b: any) => {
        const currentSpending = spendingMap.get(b.category) || 0;
        const remaining = b.monthlyLimit - currentSpending;
        return {
          id: b.id,
          category: b.category,
          monthlyLimit: parseFloat(b.monthlyLimit),
          currentSpending: parseFloat(currentSpending.toFixed(2)),
          remaining: parseFloat(remaining.toFixed(2)),
          percentUsed: parseFloat(
            ((currentSpending / b.monthlyLimit) * 100).toFixed(1)
          ),
        };
      });
    });
  }
}
