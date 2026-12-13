import express from 'express';
import { verifyToken, requireAdmin } from '../middleware/auth.js';
import { getPolicy, updatePolicy } from '../controllers/PolicyController.js';
const router = express.Router();
router.get('/:type', getPolicy);
router.put('/:type', verifyToken, requireAdmin, updatePolicy);
export default router;
