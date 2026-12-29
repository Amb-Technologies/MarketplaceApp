import express from 'express';
import Seller from '../models/Seller.js';
import Review from '../models/Review.js';
import { verifyToken, requireAdmin, requireSeller, generateToken } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';

const router = express.Router();

const makeShopSlug = (name, sellerId, sequence = 1) => {
  const base = String(name || 'shop').toLowerCase().normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'shop';
  return `${base}-${String(sellerId).slice(-6)}-${sequence}`;
};

const ensureShopProfiles = async (seller) => {
  if (!seller.shops?.length) seller.shops = [seller.shopName];
  let changed = false;
  for (const name of seller.shops) {
    if (!seller.shopProfiles.some(shop => shop.name.toLowerCase() === name.toLowerCase())) {
      seller.shopProfiles.push({ name, slug: makeShopSlug(name, seller._id, seller.shops.indexOf(name) + 1) });
      changed = true;
    }
  }
  if (changed) await seller.save();
};

router.get('/shops', verifyToken, requireSeller, async (req, res) => {
  try {
    const seller = await Seller.findById(req.user.id).select('shopName shops shopProfiles');
    if (!seller) return res.status(404).json({ success: false, message: 'Seller not found' });
    await ensureShopProfiles(seller);
    return res.json({ success: true, data: { shops: seller.shops, shopProfiles: seller.shopProfiles, activeShop: seller.shopName, limit: 2 } });
  } catch {
    return res.status(500).json({ success: false, message: 'Unable to load your shops' });
  }
});

router.get('/shops/public/:slug', async (req, res) => {
  try {
    const slug = String(req.params.slug || '').toLowerCase().trim().slice(0, 80);
    const seller = await Seller.findOne({ isVerified: true, 'shopProfiles.slug': slug })
      .select('fullName avatar shopName shops shopProfiles isVerified');
    if (!seller) return res.status(404).json({ success: false, message: 'Shop not found' });
    const shop = seller.shopProfiles.find(item => item.slug === slug);
    if (!shop) return res.status(404).json({ success: false, message: 'Shop not found' });
    return res.json({ success: true, data: { _id: seller._id, sellerId: seller._id, ownerName: seller.fullName, avatar: seller.avatar, followers: seller.followers || [], shopName: shop.name, slug: shop.slug, deliveryOptions: shop.deliveryOptions } });
  } catch {
    return res.status(400).json({ success: false, message: 'Invalid shop link' });
  }
});

router.patch('/shops/delivery', verifyToken, requireSeller, async (req, res) => {
  try {
    const { shopName, deliveryOptions } = req.body || {};
    const seller = await Seller.findById(req.user.id);
    if (!seller) return res.status(404).json({ success: false, message: 'Seller not found' });
    await ensureShopProfiles(seller);
    const shop = seller.shopProfiles.find(item => item.name === shopName);
    if (!shop) return res.status(404).json({ success: false, message: 'Shop not found' });
    const methods = ['courier', 'dispatchRider', 'pickup', 'doorstep'];
    for (const method of methods) {
      const incoming = deliveryOptions?.[method];
      if (!incoming) continue;
      const fee = Number(incoming.fee);
      if (!Number.isFinite(fee) || fee < 0 || fee > 100000000) return res.status(400).json({ success: false, message: 'Delivery fees must be valid non-negative amounts' });
      shop.deliveryOptions[method].enabled = incoming.enabled === true;
      shop.deliveryOptions[method].fee = fee;
    }
    await seller.save();
    return res.json({ success: true, data: { shopName: shop.name, deliveryOptions: shop.deliveryOptions } });
  } catch {
    return res.status(500).json({ success: false, message: 'Unable to save delivery settings' });
  }
});

router.post('/shops', verifyToken, requireSeller, async (req, res) => {
  try {
    const shopName = String(req.body?.shopName || '').trim().replace(/\s+/g, ' ');
    if (shopName.length < 2 || shopName.length > 80)
      return res.status(400).json({ success: false, message: 'Shop name must be between 2 and 80 characters' });
    const seller = await Seller.findById(req.user.id).select('shopName shops');
    if (!seller) return res.status(404).json({ success: false, message: 'Seller not found' });
    if (!seller.shops?.length) { seller.shops = [seller.shopName]; await seller.save(); }
    const shops = seller.shops;
    if (shops.some(name => name.toLowerCase() === shopName.toLowerCase()))
      return res.status(409).json({ success: false, message: 'You already own a shop with that name' });
    if (shops.length >= 2)
      return res.status(403).json({ success: false, message: 'Your account can currently create a maximum of 2 shops' });
    const slug = makeShopSlug(shopName, seller._id, seller.shops.length + 1);
    const updated = await Seller.findOneAndUpdate(
      { _id: seller._id, $expr: { $lt: [{ $size: { $ifNull: ['$shops', []] } }, 2] } },
      { $addToSet: { shops: shopName }, $push: { shopProfiles: { name: shopName, slug } } },
      { new: true }
    ).select('shopName shops shopProfiles');
    if (!updated) return res.status(409).json({ success: false, message: 'Shop limit reached. Refresh and try again.' });
    return res.status(201).json({ success: true, data: { shops: updated.shops, shopProfiles: updated.shopProfiles, activeShop: updated.shopName, limit: 2 } });
  } catch {
    return res.status(500).json({ success: false, message: 'Unable to create shop' });
  }
});

router.patch('/shops/active', verifyToken, requireSeller, async (req, res) => {
  try {
    const shopName = String(req.body?.shopName || '').trim();
    const seller = await Seller.findById(req.user.id);
    if (!seller) return res.status(404).json({ success: false, message: 'Seller not found' });
    if (seller.isBanned) return res.status(403).json({ success: false, message: 'This seller account is suspended' });
    if (!seller.shops?.length) seller.shops = [seller.shopName];
    if (!seller.shops.includes(shopName))
      return res.status(403).json({ success: false, message: 'You do not own this shop' });
    seller.shopName = shopName;
    await seller.save();
    const user = { id: seller._id.toString(), role: 'seller', email: seller.email, fullName: seller.fullName, phone: seller.phone || '', avatar: seller.avatar || '', shopName };
    const token = generateToken(user);
    return res.json({ success: true, token, user, data: { shops: seller.shops, activeShop: shopName, limit: 2 } });
  } catch {
    return res.status(500).json({ success: false, message: 'Unable to switch shop' });
  }
});

router.get('/notifications', verifyToken, requireSeller, async (req, res) => {
  try {
    const seller = await Seller.findById(req.user.id).select('notifications');
    if (!seller) return res.status(404).json({ success: false, message: 'Seller not found' });
    const notifications = [...(seller.notifications || [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 30);
    return res.json({ success: true, data: { notifications, unreadCount: notifications.filter(item => !item.read).length } });
  } catch {
    return res.status(500).json({ success: false, message: 'Unable to load notifications' });
  }
});

router.patch('/notifications/read', verifyToken, requireSeller, async (req, res) => {
  try {
    await Seller.updateOne({ _id: req.user.id }, { $set: { 'notifications.$[].read': true } });
    return res.json({ success: true });
  } catch {
    return res.status(500).json({ success: false, message: 'Unable to update notifications' });
  }
});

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
    const seller = await Seller.findOne({
      isVerified: true,
      $or: [{ shopName }, { shops: shopName }, { 'shopProfiles.name': shopName }],
    }).select('_id shopName fullName avatar followers customFollowers createdAt shops shopProfiles');
    if (!seller) return res.status(404).json({ success: false, message: 'Seller not found' });
    await ensureShopProfiles(seller);
    const shopProfile = seller.shopProfiles?.find(item => item.name.toLowerCase() === shopName.toLowerCase());
    res.json({ success: true, data: { ...seller.toObject(), shopName, deliveryOptions: shopProfile?.deliveryOptions || null } });
  } catch {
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
, 'i') } },
      ],
    }).select('_id shopName fullName avatar followers customFollowers createdAt shops shopProfiles');
    if (!seller) return res.status(404).json({ success: false, message: 'Seller not found' });
    await ensureShopProfiles(seller);
    const shopProfile = seller.shopProfiles?.find(item => item.name.toLowerCase() === shopName.toLowerCase());
    res.json({ success: true, data: { ...seller.toObject(), deliveryOptions: shopProfile?.deliveryOptions || null } });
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
