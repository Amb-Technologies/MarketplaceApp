import express from 'express';
import Seller from '../models/Seller.js';
import Review from '../models/Review.js';
import { verifyToken, requireAdmin } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const sellers = await Seller.find({ isVerified: true }).select('shopName fullName').sort({ shopName: 1 });
    res.json({ success: true, data: sellers });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Unable to retrieve sellers' });
  }
});

router.get('/ratings', async (req, res) => {
  try {
    const sellers = await Seller.find({ isVerified: true }).select('shopName fullName followers customFollowers createdAt').sort({ createdAt: -1 });
    const reviews = await Review.aggregate([{ $group: { _id: '$sellerName', avgRating: { $avg: '$rating' }, totalReviews: { $sum: 1 } } }]);
    const reviewMap = Object.fromEntries(reviews.map(review => [review._id, review]));
    const data = sellers.map(seller => {
      const review = reviewMap[seller.shopName] || { avgRating: 0, totalReviews: 0 };
      return {
        _id: seller._id, shopName: seller.shopName, fullName: seller.fullName,
        followers: seller.followers?.length || 0, customFollowers: seller.customFollowers || 0,
        avgRating: Math.round((review.avgRating || 0) * 10) / 10, totalReviews: review.totalReviews || 0,
      };
    });
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Unable to retrieve seller ratings' });
  }
});

router.get('/followed-by/:followerId', async (req, res) => {
  try {
    const followerId = String(req.params.followerId || '').slice(0, 120);
    if (!followerId) return res.status(400).json({ success: false, message: 'followerId required' });
    const sellers = await Seller.find({ followers: followerId }).select('shopName fullName avatar followers customFollowers').sort({ shopName: 1 });
    res.json({ success: true, data: sellers.map(seller => ({
      _id: seller._id, shopName: seller.shopName, fullName: seller.fullName, avatar: seller.avatar,
      followers: seller.followers?.length || 0, customFollowers: seller.customFollowers || 0,
    })) });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Unable to retrieve followed sellers' });
  }
});

router.get('/by-shop/:shopName', async (req, res) => {
  try {
    const shopName = decodeURIComponent(req.params.shopName).trim().slice(0, 120);
    const seller = await Seller.findOne({ $expr: { $eq: [{ $toLower: '$shopName' }, shopName.toLowerCase()] }, isVerified: true })
      .select('_id shopName fullName avatar followers customFollowers createdAt');
    if (!seller) return res.status(404).json({ success: false, message: 'Seller not found' });
    res.json({ success: true, data: seller });
  } catch (err) {
    res.status(400).json({ success: false, message: 'Invalid seller lookup' });
  }
});

router.post('/:id/follow', rateLimit({ windowMs: 60 * 60 * 1000, max: 60 }), async (req, res) => {
  try {
    const followerId = typeof req.body.followerId === 'string' ? req.body.followerId.trim() : '';
    if (!followerId || followerId.length > 120) return res.status(400).json({ success: false, message: 'Valid followerId required' });
    const seller = await Seller.findOne({ _id: req.params.id, isVerified: true });
    if (!seller) return res.status(404).json({ success: false, message: 'Seller not found' });
    const already = seller.followers.includes(followerId);
    if (already) seller.followers = seller.followers.filter(id => id !== followerId);
    else if (seller.followers.length < 100000) seller.followers.push(followerId);
    await seller.save();
    res.json({ success: true, following: !already, followers: seller.followers.length });
  } catch (err) {
    res.status(400).json({ success: false, message: 'Unable to update follow status' });
  }
});

router.patch('/:id/custom-followers', verifyToken, requireAdmin, async (req, res) => {
  try {
    const value = Number(req.body.customFollowers);
    if (!Number.isInteger(value) || value < 0 || value > 100000000) return res.status(400).json({ success: false, message: 'Invalid follower count' });
    const seller = await Seller.findByIdAndUpdate(req.params.id, { customFollowers: value }, { new: true })
      .select('_id shopName fullName avatar customFollowers');
    if (!seller) return res.status(404).json({ success: false, message: 'Seller not found' });
    res.json({ success: true, data: seller });
  } catch (err) {
    res.status(400).json({ success: false, message: 'Unable to update seller followers' });
  }
});

export default router;
