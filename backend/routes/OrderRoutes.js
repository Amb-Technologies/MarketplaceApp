import express from 'express';
import { verifyToken, requireAdmin, requireSeller, requireUser } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import {
 placeOrder, placeGuestOrder, getUserOrders, getUserOrder, cancelUserOrder, reorderItems,
 getSellerOrders, updateOrderStatus, sellerDeleteOrder, sellerBulkDeleteOrders,
 adminGetAllOrders, adminGetOrder, adminUpdateOrderStatus, adminUpdatePaymentStatus,
 adminDeleteOrder, adminBulkDeleteOrders,
} from '../controllers/OrderController.js';
const router = express.Router();
router.post('/guest', rateLimit({ windowMs: 15 * 60 * 1000, max: 10 }), placeGuestOrder);
router.post('/', verifyToken, requireUser, placeOrder);
router.get('/my-orders', verifyToken, requireUser, getUserOrders);
router.get('/my-orders/:id', verifyToken, requireUser, getUserOrder);
router.post('/:id/cancel', verifyToken, requireUser, cancelUserOrder);
router.post('/:id/reorder', verifyToken, requireUser, reorderItems);
router.get('/seller', verifyToken, requireSeller, getSellerOrders);
router.patch('/:id/status', verifyToken, requireSeller, updateOrderStatus);
router.delete('/seller/bulk-delete', verifyToken, requireSeller, sellerBulkDeleteOrders);
router.delete('/:id/seller-delete', verifyToken, requireSeller, sellerDeleteOrder);
router.get('/admin/all', verifyToken, requireAdmin, adminGetAllOrders);
router.get('/admin/:id', verifyToken, requireAdmin, adminGetOrder);
router.patch('/admin/:id/status', verifyToken, requireAdmin, adminUpdateOrderStatus);
router.patch('/admin/:id/payment', verifyToken, requireAdmin, adminUpdatePaymentStatus);
router.delete('/admin/bulk-delete', verifyToken, requireAdmin, adminBulkDeleteOrders);
router.delete('/admin/:id', verifyToken, requireAdmin, adminDeleteOrder);
export default router;
