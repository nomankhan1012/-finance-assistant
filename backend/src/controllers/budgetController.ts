import { Request, Response } from 'express';
import { BudgetService } from '../services/budgetService';

export class BudgetController {
  static async create(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.userId;
      const { category, monthlyLimit } = req.body;

      if (!category || !monthlyLimit || monthlyLimit <= 0) {
        res.status(400).json({ error: 'Category and a positive monthly limit are required.' });
        return;
      }

      const budget = await BudgetService.create(userId, category, monthlyLimit);
      res.status(201).json({ budget });
    } catch (error: any) {
      if (error.message.includes('already exists')) {
        res.status(409).json({ error: error.message });
        return;
      }
      res.status(500).json({ error: 'Failed to create budget.' });
    }
  }

  static async getAll(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.userId;
      const budgets = await BudgetService.getAll(userId);
      res.json({ budgets });
    } catch {
      res.status(500).json({ error: 'Failed to fetch budgets.' });
    }
  }

  static async getStatus(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.userId;
      const status = await BudgetService.getStatus(userId);
      res.json({ budgets: status });
    } catch {
      res.status(500).json({ error: 'Failed to fetch budget status.' });
    }
  }

  static async update(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.userId;
      const { id } = req.params;
      const { category, monthlyLimit } = req.body;

      const budget = await BudgetService.update(userId, id, { category, monthlyLimit });
      res.json({ budget });
    } catch (error: any) {
      if (error.message === 'Budget not found.') {
        res.status(404).json({ error: error.message });
        return;
      }
      res.status(500).json({ error: 'Failed to update budget.' });
    }
  }

  static async delete(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.userId;
      const { id } = req.params;

      await BudgetService.delete(userId, id);
      res.json({ success: true });
    } catch (error: any) {
      if (error.message === 'Budget not found.') {
        res.status(404).json({ error: error.message });
        return;
      }
      res.status(500).json({ error: 'Failed to delete budget.' });
    }
  }
}
