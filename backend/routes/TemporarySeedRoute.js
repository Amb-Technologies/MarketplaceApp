import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import Admin from '../models/Admin.js';
import Seller from '../models/Seller.js';
import User from '../models/User.js';
import Product from '../models/Product.js';

const router = Router();
const safeEqual = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

router.post('/', async (req, res) => {
  const expected = process.env.VENDO_SEED_TOKEN;
  if (process.env.NODE_ENV !== 'production' || !expected ||
      !safeEqual(req.get('x-vendo-seed-token'), expected)) {
    return res.status(404).json({ success: false, message: 'Not found' });
  }

  const passwordKeys = [
    'VENDO_ADMIN_PASSWORD', 'VENDO_SELLER_ONE_PASSWORD',
    'VENDO_SELLER_TWO_PASSWORD', 'VENDO_BUYER_ONE_PASSWORD',
    'VENDO_BUYER_TWO_PASSWORD',
  ];
  if (passwordKeys.some((key) => !process.env[key] || process.env[key].length < 12)) {
    return res.status(500).json({ success: false, message: 'Seed configuration incomplete' });
  }

  try {
    const hash = (value) => bcrypt.hash(value, 12);
    const adminData = { fullName: 'Vendo Demo Administrator', email: 'admin.demo@vendo.example', phone: '+2348000000101' };
    const admin = await Admin.findOneAndUpdate(
      { email: adminData.email },
      { $set: { ...adminData, avatar: '', password: await hash(process.env.VENDO_ADMIN_PASSWORD) } },
      { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
    );

    const sellerData = [
      { fullName: 'Ada Okafor', shopName: 'Ada Fashion House', email: 'seller.one@vendo.example', phone: '+2348000000102', password: process.env.VENDO_SELLER_ONE_PASSWORD },
      { fullName: 'Tunde Bello', shopName: 'Tunde Tech Store', email: 'seller.two@vendo.example', phone: '+2348000000103', password: process.env.VENDO_SELLER_TWO_PASSWORD },
    ];
    const sellers = [];
    for (const data of sellerData) {
      const seller = await Seller.findOneAndUpdate(
        { email: data.email },
        { $set: { ...data, avatar: '', isVerified: true, followers: [], customFollowers: 0, password: await hash(data.password) } },
        { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
      );
      sellers.push(seller);
    }

    const buyerData = [
      { fullName: 'Amara Customer', email: 'buyer.one@vendo.example', phone: '+2348000000104', password: process.env.VENDO_BUYER_ONE_PASSWORD },
      { fullName: 'David Customer', email: 'buyer.two@vendo.example', phone: '+2348000000105', password: process.env.VENDO_BUYER_TWO_PASSWORD },
    ];
    const buyers = [];
    for (const data of buyerData) {
      const buyer = await User.findOneAndUpdate(
        { email: data.email },
        { $set: { ...data, password: await hash(data.password), verificationStatus: 'verified', isBanned: false, avatar: '',
          addresses: [{ address: '12 Demo Market Road', postalCode: '900001', city: 'Abuja', state: 'FCT', country: 'Nigeria', phone: data.phone, isDefaultShipping: true, isDefaultBilling: true }] } },
        { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
      );
      buyers.push(buyer);
    }

    const products = [
      { category: 'Fashion', subCategory: 'Women Clothing', brand: 'Ada Select', title: 'Classic Ankara Two-Piece Set', description: 'A colourful ready-to-wear Ankara two-piece outfit for casual outings and events.', price: 13000, stockCount: 18, image: 'https://www.madkollection.com/cdn/shop/products/DSC09046_85cf1cfb-8e1d-4e51-90b0-01685fc0d4ef.jpg?v=1656112488&width=2400', seller: 'Ada Fashion House' },
      { category: 'Fashion', subCategory: 'Bags', brand: 'Ada Select', title: 'Everyday Structured Handbag', description: 'A versatile structured handbag with a spacious main compartment.', price: 21995, stockCount: 24, image: 'https://www.callenford.com/cdn/shop/files/4_24699bad-6bcb-4033-ae66-0d5741113a50.png?v=1767783237&width=1080', seller: 'Ada Fashion House' },
      { category: 'Fashion', subCategory: 'Shoes', brand: 'Ada Select', title: 'Ladies Elegant Flat Shoes', description: 'Comfortable everyday flats with a clean, elegant finish.', price: 9025, stockCount: 30, image: 'https://imagescdn.vanheusenindia.com/img/app/product/4/40052902-21322255.jpg', seller: 'Ada Fashion House' },
      { category: 'Electronics', subCategory: 'Accessories', brand: 'TTech', title: 'Wireless Bluetooth Headphones', description: 'Over-ear wireless headphones for music, calls and everyday use.', price: 21999, stockCount: 15, image: 'https://gcdn.meidianbang.cn/comdata/84996/product/202307031907159EED4DA147A8614F_b.jpg', seller: 'Tunde Tech Store' },
      { category: 'Electronics', subCategory: 'Accessories', brand: 'TTech', title: 'Fast Charging Power Bank 20000mAh', description: 'High-capacity portable charging for compatible phones and devices.', price: 13500, stockCount: 20, image: 'https://images.thepromogroup.co.za/products/2026/02/1770876397_vkx9010gmv2_1.png', seller: 'Tunde Tech Store' },
      { category: 'Electronics', subCategory: 'Computer Accessories', brand: 'TTech', title: 'Wireless Optical Mouse', description: 'Compact wireless mouse suitable for laptops and desktop computers.', price: 3384, stockCount: 40, image: 'https://www.firstshop.co.za/cdn/shop/files/novkbm001-mice-45580523012260.jpg?v=1721086850&width=1214', seller: 'Tunde Tech Store' },
    ];
    for (const item of products) {
      const { title, seller, ...details } = item;
      await Product.findOneAndUpdate(
        { seller, title },
        { $set: { ...details, seller, image2: '', image3: '', published: true, featured: false, todaysDeal: false,
          refundable: true, shippingType: 'free', Product_Condition: 'New', Location: 'Abuja, Nigeria', minQty: 1 } },
        { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
      );
    }

    return res.json({ success: true, accounts: { admin: admin.email, sellers: sellers.map(x => x.email), buyers: buyers.map(x => x.email) }, products: products.length });
  } catch (error) {
    console.error('One-time seed failed:', error?.name || 'DatabaseError');
    return res.status(500).json({ success: false, message: 'Seeding failed; inspect server logs' });
  }
});

export default router;
