import { Request, Response } from 'express';
import { TransactionService } from '../services/transactionService';

export class TransactionController {
  static async importCsv(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.userId;
      const file = req.file;

      if (!file) {
        res.status(400).json({ error: 'No CSV file provided.' });
        return;
      }

      const result = await TransactionService.importCsv(userId, file.buffer);
      res.json({
        message: `Import complete: ${result.imported} imported, ${result.skipped} duplicates skipped.`,
        ...result,
      });
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'CSV import failed.' });
    }
  }

  static async getTransactions(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.userId;
      const {
        page, limit, category, startDate, endDate,
        search, sortBy, sortOrder
      } = req.query;

      const result = await TransactionService.getTransactions(userId, {
        page: page ? parseInt(page as string) : undefined,
        limit: limit ? parseInt(limit as string) : undefined,
        category: category as string,
        startDate: startDate as string,
        endDate: endDate as string,
        search: search as string,
        sortBy: sortBy as string,
        sortOrder: sortOrder as 'ASC' | 'DESC',
      });

      res.json(result);
    } catch {
      res.status(500).json({ error: 'Failed to fetch transactions.' });
    }
  }

  static async getSummary(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.userId;
      const summary = await TransactionService.getSpendingSummary(userId);
      res.json(summary);
    } catch {
      res.status(500).json({ error: 'Failed to fetch summary.' });
    }
  }

  static async getSubscriptions(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.userId;
      const subscriptions = await TransactionService.detectSubscriptions(userId);
      res.json({ subscriptions });
    } catch {
      res.status(500).json({ error: 'Failed to detect subscriptions.' });
    }
  }

  static async getAnomalies(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.userId;
      const anomalies = await TransactionService.detectAnomalies(userId);
      res.json({ anomalies });
    } catch {
      res.status(500).json({ error: 'Failed to detect anomalies.' });
    }
  }
}
