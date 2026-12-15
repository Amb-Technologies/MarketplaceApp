import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import Seller from '../models/Seller.js';
import Product from '../models/Product.js';

const sellerEmail = String(process.env.VENDO_DEMO_SELLER_EMAIL || '').trim().toLowerCase();
if (!process.env.MONGODB_URI || !sellerEmail) {
  console.error('MONGODB_URI and VENDO_DEMO_SELLER_EMAIL are required.');
  process.exit(1);
}

const products = [
  { category: 'Electronics', subCategory: 'Audio', brand: 'SoundWave', title: 'Wireless Bluetooth Headphones', price: 28900, stockCount: 18, image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=900&q=85' },
  { category: 'Electronics', subCategory: 'Mobile Accessories', brand: 'VoltPro', title: '20,000mAh Fast Charging Power Bank', price: 24500, stockCount: 22, image: 'https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=900&q=85' },
  { category: 'Electronics', subCategory: 'Computer Accessories', brand: 'ClickTech', title: 'Ergonomic Wireless Mouse', price: 8500, stockCount: 35, image: 'https://images.unsplash.com/photo-1527814050087-3793815479db?w=900&q=85' },
  { category: 'Electronics', subCategory: 'Wearables', brand: 'TimeCraft', title: 'Minimal Classic Wristwatch', price: 37500, stockCount: 12, image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=900&q=85' },
  { category: 'Electronics', subCategory: 'Photography', brand: 'CapturePro', title: 'Compact Digital Camera', price: 185000, stockCount: 5, image: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=900&q=85' },
  { category: 'Fashion', subCategory: 'Bags', brand: 'UrbanCarry', title: 'Everyday Leather Crossbody Bag', price: 32000, stockCount: 14, image: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=900&q=85' },
  { category: 'Fashion', subCategory: 'Shoes', brand: 'Stride', title: 'Unisex Lifestyle Sneakers', price: 42000, stockCount: 20, image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=900&q=85' },
  { category: 'Fashion', subCategory: 'Accessories', brand: 'Sunline', title: 'Classic UV Protection Sunglasses', price: 12500, stockCount: 28, image: 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=900&q=85' },
  { category: 'Fashion', subCategory: 'Womenswear', brand: 'Loom & Thread', title: 'Modern Casual Outfit', price: 27500, stockCount: 16, image: 'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=900&q=85' },
  { category: 'Home & Living', subCategory: 'Furniture', brand: 'NestHome', title: 'Modern Accent Lounge Chair', price: 245000, stockCount: 4, image: 'https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?w=900&q=85' },
  { category: 'Home & Living', subCategory: 'Decor', brand: 'NestHome', title: 'Decorative Ceramic Vase', price: 14500, stockCount: 25, image: 'https://images.unsplash.com/photo-1578500494198-246f612d3b3d?w=900&q=85' },
  { category: 'Home & Living', subCategory: 'Lighting', brand: 'Luma', title: 'Contemporary Table Lamp', price: 28500, stockCount: 11, image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=900&q=85' },
  { category: 'Beauty', subCategory: 'Skincare', brand: 'PureGlow', title: 'Daily Skincare Essentials Set', price: 18500, stockCount: 30, image: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=900&q=85' },
  { category: 'Beauty', subCategory: 'Fragrance', brand: 'ScentHouse', title: 'Signature Eau de Parfum', price: 39500, stockCount: 9, image: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=900&q=85' },
  { category: 'Sports', subCategory: 'Fitness', brand: 'ActiveLife', title: 'Adjustable Dumbbell Set', price: 67500, stockCount: 8, image: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=900&q=85' },
  { category: 'Sports', subCategory: 'Accessories', brand: 'ActiveLife', title: 'Insulated Sports Water Bottle', price: 9500, stockCount: 32, image: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=900&q=85' },
  { category: 'Books', subCategory: 'Personal Development', brand: 'ReadWell', title: 'Personal Growth Hardcover Book', price: 7800, stockCount: 40, image: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=900&q=85' },
  { category: 'Accessories', subCategory: 'Tech Accessories', brand: 'DeskMate', title: 'Laptop Sleeve and Organizer', price: 16500, stockCount: 19, image: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=900&q=85' },
  { category: 'Electronics', subCategory: 'Mobile Phones', brand: 'Nova Mobile', title: 'Smartphone 128GB Storage', price: 285000, stockCount: 6, image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=900&q=85' },
  { category: 'Home & Living', subCategory: 'Kitchen', brand: 'DailyKitchen', title: 'Premium Coffee Maker', price: 89500, stockCount: 7, image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=900&q=85' },
];

try {
  await connectDB();
  const seller = await Seller.findOne({ email: sellerEmail }).select('email shopName');
  if (!seller) throw new Error('Seller account not found. Confirm the seller email and try again.');
  if (!seller.shopName) throw new Error('The seller account does not have a shop name yet.');

  let createdOrUpdated = 0;
  for (const item of products) {
    await Product.findOneAndUpdate(
      { seller: seller.shopName, title: item.title },
      { $set: {
        ...item, seller: seller.shopName, image2: '', image3: '',
        description: item.title + ' — selected for the Vendo demonstration catalogue.',
        published: true, featured: false, todaysDeal: false, refundable: true,
        shippingType: 'free', Product_Condition: 'New',
        Location: 'Nigeria', minQty: 1, unit: 'piece',
      } },
      { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
    );
    createdOrUpdated += 1;
  }

  console.log('VENDO_SELLER_PRODUCT_SEED=' + JSON.stringify({
    sellerEmail: seller.email, shopName: seller.shopName,
    productsCreatedOrUpdated: createdOrUpdated,
    priceRange: { min: Math.min(...products.map(p => p.price)), max: Math.max(...products.map(p => p.price)) },
  }));
} catch (error) {
  console.error('Seller product seeding failed:', error.message || error.name);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect().catch(() => {});
}
