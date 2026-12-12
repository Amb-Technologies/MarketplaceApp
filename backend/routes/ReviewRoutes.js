import express from 'express';
import { verifyToken, requireAdmin, requireUser } from '../middleware/auth.js';
import { getReviewsBySeller, createReview, deleteReview } from '../controllers/ReviewController.js';
const router = express.Router();
router.get('/:sellerName', getReviewsBySeller);
router.post('/', verifyToken, requireUser, createReview);
router.delete('/:id', verifyToken, requireAdmin, deleteReview);
export default router;
