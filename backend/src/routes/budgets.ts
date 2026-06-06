import { Router } from 'express';
import { BudgetController } from '../controllers/budgetController';
import { authenticate } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.post('/', BudgetController.create);
router.get('/', BudgetController.getAll);
router.get('/status', BudgetController.getStatus);
router.put('/:id', BudgetController.update);
router.delete('/:id', BudgetController.delete);

export default router;
