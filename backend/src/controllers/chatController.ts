import { Request, Response } from 'express';
import { handleChat, extractReceiptData } from '../ai/pipeline';
import { Receipt, Transaction } from '../models';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import path from 'path';
import { config } from '../config';

export class ChatController {
  static async sendMessage(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.userId;
      const { message, sessionId } = req.body;

      if (!message || typeof message !== 'string' || message.trim().length === 0) {
        res.status(400).json({ error: 'Message is required.' });
        return;
      }

      if (message.length > 2000) {
        res.status(400).json({ error: 'Message too long. Maximum 2000 characters.' });
        return;
      }

      const session = sessionId || uuidv4();
      const result = await handleChat(userId, session, message.trim());

      res.json({
        response: result.response,
        intent: result.intent,
        sessionId: session,
      });
    } catch (error: any) {
      console.error('[Chat] Error:', error.message);
      res.status(500).json({
        error: 'I had trouble processing your request. Please try again.',
      });
    }
  }

  static async uploadReceipt(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.userId;
      const file = req.file;

      if (!file) {
        res.status(400).json({ error: 'No receipt image provided.' });
        return;
      }

      if (!config.upload.allowedImageTypes.includes(file.mimetype)) {
        res.status(400).json({
          error: 'Invalid file type. Accepted: JPEG, PNG, WebP, HEIC.',
        });
        return;
      }

      // Save file with secure UUID name
      const fileExt = path.extname(file.originalname).toLowerCase() || '.jpg';
      const safeFileName = `${uuidv4()}${fileExt}`;
      const uploadDir = config.upload.uploadDir;

      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }

      const filePath = path.join(uploadDir, safeFileName);
      fs.writeFileSync(filePath, file.buffer);

      const imageBase64 = file.buffer.toString('base64');
      const receiptData = await extractReceiptData(imageBase64);

      const receipt = await Receipt.create({
        userId,
        imageUrl: `/uploads/${safeFileName}`,
        merchant: receiptData.merchant,
        amount: receiptData.amount,
        receiptDate: receiptData.date,
        items: receiptData.items,
        confidenceScore: receiptData.confidenceScore,
      });

      // Create transaction if confidence is high enough
      let transaction = null;
      if (receiptData.confidenceScore >= 0.5 && receiptData.amount > 0) {
        transaction = await Transaction.create({
          userId,
          merchant: receiptData.merchant,
          category: 'receipt_expense',
          amount: receiptData.amount,
          transactionDate: receiptData.date,
          description: `Receipt scan: ${receiptData.items.map((i: any) => i.name).join(', ')}`,
          source: 'receipt_scan',
        });

        await receipt.update({ transactionId: transaction.id });
      }

      res.json({
        receipt: {
          id: receipt.id,
          merchant: receiptData.merchant,
          amount: receiptData.amount,
          date: receiptData.date,
          items: receiptData.items,
          confidenceScore: receiptData.confidenceScore,
        },
        transaction: transaction ? { id: transaction.id } : null,
        message: receiptData.confidenceScore >= 0.5
          ? `Receipt processed! ${receiptData.merchant} - $${receiptData.amount} added as an expense.`
          : `Receipt processed with low confidence (${(receiptData.confidenceScore * 100).toFixed(0)}%). Please verify the details.`,
      });
    } catch (error: any) {
      console.error('[Receipt] Error:', error.message);
      res.status(500).json({ error: 'Failed to process receipt.' });
    }
  }

  static async getHistory(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.userId;
      const { sessionId } = req.params;
      const { ChatMessage } = require('../models');

      const messages = await ChatMessage.findAll({
        where: { userId, sessionId },
        order: [['createdAt', 'ASC']],
        attributes: ['id', 'role', 'content', 'metadata', 'createdAt'],
      });

      res.json({ messages });
    } catch {
      res.status(500).json({ error: 'Failed to fetch chat history.' });
    }
  }

  static async getMemories(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user.userId;
      const { Memory } = require('../models');

      const memories = await Memory.findAll({
        where: { userId },
        attributes: ['id', 'key', 'value', 'source', 'createdAt'],
        order: [['createdAt', 'DESC']],
      });

      res.json({ memories });
    } catch {
      res.status(500).json({ error: 'Failed to fetch memories.' });
    }
  }
}
