import { Router } from 'express';
import { ChatController } from '../controllers/chatController';
import { authenticate } from '../middleware/auth';
import multer from 'multer';
import rateLimit from 'express-rate-limit';

const router = Router();

// Rate limit chat to prevent abuse / excessive API costs
const chatLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 20, // 20 messages per minute
  message: { error: 'Too many requests. Please slow down.' },
});

// Configure multer for receipt image upload
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (_req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files (JPEG, PNG, WebP, HEIC) are allowed.'));
    }
  },
});

router.use(authenticate);

router.post('/message', chatLimiter, ChatController.sendMessage);
router.post('/receipt', imageUpload.single('image'), ChatController.uploadReceipt);
router.get('/history/:sessionId', ChatController.getHistory);
router.get('/memories', ChatController.getMemories);

export default router;
