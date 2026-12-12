import express from 'express';
import { verifyToken, requireAdmin } from '../middleware/auth.js';
import {
 getFlashSale, updateFlashSale, updateBanner, addDeal, updateDeal, deleteDeal,
 getDealProducts, addProductToDeal, removeProductFromDeal, addSegment, updateSegment,
 deleteSegment, addProductToSegment, removeProductFromSegment, getSegmentProducts,
} from '../controllers/FlashSaleController.js';
const router = express.Router();

router.get('/', getFlashSale);
router.get('/deals/:id/products', getDealProducts);
router.get('/segments/:segId/products', getSegmentProducts);

router.use(verifyToken, requireAdmin);
router.put('/', updateFlashSale);
router.patch('/banner', updateBanner);
router.post('/deals', addDeal);
router.put('/deals/:id', updateDeal);
router.delete('/deals/:id', deleteDeal);
router.post('/deals/:id/products', addProductToDeal);
router.delete('/deals/:id/products/:productId', removeProductFromDeal);
router.post('/segments', addSegment);
router.put('/segments/:segId', updateSegment);
router.delete('/segments/:segId', deleteSegment);
router.post('/segments/:segId/products', addProductToSegment);
router.delete('/segments/:segId/products/:productId', removeProductFromSegment);
export default router;
