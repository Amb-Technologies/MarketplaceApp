import express from 'express';
import { verifyToken, requireAdmin } from '../middleware/auth.js';
import { getFooter, updateFooter } from '../controllers/FooterController.js';
const router = express.Router();
router.get('/', getFooter);
router.put('/', verifyToken, requireAdmin, updateFooter);
export default router;
