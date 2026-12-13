import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import Admin from '../models/Admin.js';
import Seller from '../models/Seller.js';
import User from '../models/User.js';
import Product from '../models/Product.js';

const expected = {
  admin: ['admin.demo@vendo.example'],
  sellers: ['seller.one@vendo.example', 'seller.two@vendo.example'],
  buyers: ['buyer.one@vendo.example', 'buyer.two@vendo.example'],
  products: [
    ['Ada Fashion House', 'Classic Ankara Two-Piece Set'],
    ['Ada Fashion House', 'Everyday Structured Handbag'],
    ['Ada Fashion House', 'Ladies Elegant Flat Shoes'],
    ['Tunde Tech Store', 'Wireless Bluetooth Headphones'],
    ['Tunde Tech Store', 'Fast Charging Power Bank 20000mAh'],
    ['Tunde Tech Store', 'Wireless Optical Mouse'],
  ],
};

try {
  await connectDB();
  const [adminCount, sellerCount, buyerCount] = await Promise.all([
    Admin.countDocuments({ email: { $in: expected.admin } }),
    Seller.countDocuments({ email: { $in: expected.sellers } }),
    User.countDocuments({ email: { $in: expected.buyers } }),
  ]);
  const productChecks = await Promise.all(expected.products.map(([seller, title]) =>
    Product.exists({ seller, title, published: true }),
  ));
  const result = {
    adminAccounts: adminCount,
    sellerAccounts: sellerCount,
    buyerAccounts: buyerCount,
    productsFound: productChecks.filter(Boolean).length,
    expected: { adminAccounts: 1, sellerAccounts: 2, buyerAccounts: 2, products: 6 },
  };
  console.log('VENDO_DEMO_SEED_VERIFICATION=' + JSON.stringify(result));
  if (adminCount !== 1 || sellerCount !== 2 || buyerCount !== 2 || result.productsFound !== 6) {
    process.exitCode = 1;
  }
} catch (error) {
  console.error('Demo data verification failed:', error.name || 'DatabaseError');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect().catch(() => {});
}
