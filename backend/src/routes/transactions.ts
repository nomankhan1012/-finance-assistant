import { Router } from 'express';
import { TransactionController } from '../controllers/transactionController';
import { authenticate } from '../middleware/auth';
import multer from 'multer';

const router = Router();

// Configure multer for CSV upload (memory storage for streaming)
const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (_req, file, cb) => {
    const allowedTypes = ['text/csv', 'application/vnd.ms-excel', 'text/plain'];
    if (allowedTypes.includes(file.mimetype) || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed.'));
    }
  },
});

router.use(authenticate);

router.post('/import', csvUpload.single('file'), TransactionController.importCsv);
router.get('/', TransactionController.getTransactions);
router.get('/summary', TransactionController.getSummary);
router.get('/subscriptions', TransactionController.getSubscriptions);
router.get('/anomalies', TransactionController.getAnomalies);

export default router;
