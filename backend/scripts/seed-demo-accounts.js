import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import connectDB from '../config/db.js';
import Admin from '../models/Admin.js';
import Seller from '../models/Seller.js';
import User from '../models/User.js';
import Product from '../models/Product.js';

const required = [
  'MONGODB_URI',
  'VENDO_ADMIN_PASSWORD',
  'VENDO_SELLER_ONE_PASSWORD',
  'VENDO_SELLER_TWO_PASSWORD',
  'VENDO_BUYER_ONE_PASSWORD',
  'VENDO_BUYER_TWO_PASSWORD',
];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`Missing required environment variables: ${missing.join(', ')}`);
  process.exit(1);
}
for (const key of required.slice(1)) {
  if (process.env[key].length < 12) {
    console.error(`${key} must be at least 12 characters long.`);
    process.exit(1);
  }
}

const hash = async (value) => bcrypt.hash(value, 12);

const accounts = {
  admin: {
    fullName: 'Vendo Demo Administrator',
    email: 'admin.demo@vendo.example',
    phone: '+2348000000101',
    password: process.env.VENDO_ADMIN_PASSWORD,
  },
  sellers: [
    {
      fullName: 'Ada Okafor',
      shopName: 'Ada Fashion House',
      email: 'seller.one@vendo.example',
      phone: '+2348000000102',
      password: process.env.VENDO_SELLER_ONE_PASSWORD,
    },
    {
      fullName: 'Tunde Bello',
      shopName: 'Tunde Tech Store',
      email: 'seller.two@vendo.example',
      phone: '+2348000000103',
      password: process.env.VENDO_SELLER_TWO_PASSWORD,
    },
  ],
  buyers: [
    {
      fullName: 'Amara Customer',
      email: 'buyer.one@vendo.example',
      phone: '+2348000000104',
      password: process.env.VENDO_BUYER_ONE_PASSWORD,
    },
    {
      fullName: 'David Customer',
      email: 'buyer.two@vendo.example',
      phone: '+2348000000105',
      password: process.env.VENDO_BUYER_TWO_PASSWORD,
    },
  ],
};

const productSets = [
  {
    shopName: 'Ada Fashion House',
    products: [
      { category: 'Fashion', subCategory: 'Women Clothing', brand: 'Ada Select', title: 'Classic Ankara Two-Piece Set', description: 'A colourful ready-to-wear Ankara two-piece outfit for casual outings and events.', price: 13000, stockCount: 18, image: 'https://www.madkollection.com/cdn/shop/products/DSC09046_85cf1cfb-8e1d-4e51-90b0-01685fc0d4ef.jpg?v=1656112488&width=2400' },
      { category: 'Fashion', subCategory: 'Bags', brand: 'Ada Select', title: 'Everyday Structured Handbag', description: 'A versatile structured handbag with a spacious main compartment.', price: 21995, stockCount: 24, image: 'https://www.callenford.com/cdn/shop/files/4_24699bad-6bcb-4033-ae66-0d5741113a50.png?v=1767783237&width=1080' },
      { category: 'Fashion', subCategory: 'Shoes', brand: 'Ada Select', title: 'Ladies Elegant Flat Shoes', description: 'Comfortable everyday flats with a clean, elegant finish.', price: 9025, stockCount: 30, image: 'https://imagescdn.vanheusenindia.com/img/app/product/4/40052902-21322255.jpg' },
    ],
  },
  {
    shopName: 'Tunde Tech Store',
    products: [
      { category: 'Electronics', subCategory: 'Accessories', brand: 'TTech', title: 'Wireless Bluetooth Headphones', description: 'Over-ear wireless headphones for music, calls and everyday use.', price: 21999, stockCount: 15, image: 'https://gcdn.meidianbang.cn/comdata/84996/product/202307031907159EED4DA147A8614F_b.jpg' },
      { category: 'Electronics', subCategory: 'Accessories', brand: 'TTech', title: 'Fast Charging Power Bank 20000mAh', description: 'High-capacity portable charging for compatible phones and devices.', price: 13500, stockCount: 20, image: 'https://images.thepromogroup.co.za/products/2026/02/1770876397_vkx9010gmv2_1.png' },
      { category: 'Electronics', subCategory: 'Computer Accessories', brand: 'TTech', title: 'Wireless Optical Mouse', description: 'Compact wireless mouse suitable for laptops and desktop computers.', price: 3384, stockCount: 40, image: 'https://www.firstshop.co.za/cdn/shop/files/novkbm001-mice-45580523012260.jpg?v=1721086850&width=1214' },
    ],
  },
];

const upsertAccount = async (Model, filter, data) => {
  const password = await hash(data.password);
  return Model.findOneAndUpdate(
    filter,
    { $set: { ...data, password } },
    { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
  );
};

try {
  await connectDB();

  const admin = await upsertAccount(Admin, { email: accounts.admin.email }, {
    ...accounts.admin, avatar: '',
  });

  const sellers = [];
  for (const sellerData of accounts.sellers) {
    const seller = await upsertAccount(Seller, { email: sellerData.email }, {
      ...sellerData, avatar: '', isVerified: true, followers: [], customFollowers: 0,
    });
    sellers.push(seller);
  }

  const buyers = [];
  for (const buyerData of accounts.buyers) {
    const buyer = await upsertAccount(User, { email: buyerData.email }, {
      ...buyerData,
      verificationStatus: 'verified',
      isBanned: false,
      avatar: '',
      addresses: [{
        address: '12 Demo Market Road',
        postalCode: '900001',
        city: 'Abuja',
        state: 'FCT',
        country: 'Nigeria',
        phone: buyerData.phone,
        isDefaultShipping: true,
        isDefaultBilling: true,
      }],
    });
    buyers.push(buyer);
  }

  let productCount = 0;
  for (const group of productSets) {
    for (const productData of group.products) {
      await Product.findOneAndUpdate(
        { seller: group.shopName, title: productData.title },
        {
          $set: {
            ...productData,
            image: productData.image,
            image2: '',
            image3: '',
            seller: group.shopName,
            published: true,
            featured: false,
            todaysDeal: false,
            refundable: true,
            shippingType: 'free',
            Product_Condition: 'New',
            Location: 'Abuja, Nigeria',
            minQty: 1,
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
      );
      productCount += 1;
    }
  }

  const result = {
    database: process.env.MONGODB_DATABASE || 'marketplaceapp',
    admin: { email: admin.email, id: String(admin._id) },
    sellers: sellers.map((seller) => ({ email: seller.email, shopName: seller.shopName, id: String(seller._id) })),
    buyers: buyers.map((buyer) => ({ email: buyer.email, id: String(buyer._id) })),
    productsCreatedOrUpdated: productCount,
  };
  console.log('VENDO_DEMO_SEED_RESULT=' + JSON.stringify(result));
  console.log('Demo accounts and products are now stored in MongoDB.');
} catch (error) {
  console.error('Demo account seeding failed:', error.name || 'DatabaseError');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect().catch(() => {});
}
