import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import Seller from '../models/Seller.js';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Home from '../models/Home.js';
import FlashSale from '../models/FlashSale.js';
import Policy from '../models/Policy.js';

const sellerEmails = String(process.env.VENDO_SELLER_EMAILS || 'cottontailsave@gmail.com,seller.one@vendo.example,seller.two@vendo.example')
  .split(',').map(value => value.trim().toLowerCase()).filter(Boolean);

const categoryData = [
  ['Phones & Tablets', 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=900&q=85', ['Smartphones', 'Tablets', 'Phone accessories', 'Chargers'], true],
  ['Computers & Accessories', 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=900&q=85', ['Laptops', 'Desktops', 'Keyboards', 'Mice', 'Storage'], true],
  ['Electronics', 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=900&q=85', ['Audio', 'Cameras', 'Televisions', 'Wearables'], true],
  ['Fashion', 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=900&q=85', ['Women', 'Men', 'Shoes', 'Bags', 'Accessories'], true],
  ['Beauty & Personal Care', 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=900&q=85', ['Skincare', 'Haircare', 'Makeup', 'Fragrance'], true],
  ['Home & Kitchen', 'https://images.unsplash.com/photo-1556911220-bff31c812dba?w=900&q=85', ['Kitchenware', 'Appliances', 'Storage', 'Bedding'], true],
  ['Furniture & Decor', 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=900&q=85', ['Living room', 'Bedroom', 'Lighting', 'Decor'], false],
  ['Supermarket', 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=900&q=85', ['Food cupboard', 'Drinks', 'Household supplies'], false],
  ['Baby, Kids & Toys', 'https://images.unsplash.com/photo-1516627145497-ae6968895b74?w=900&q=85', ['Baby care', 'Kids clothing', 'Toys', 'Learning'], false],
  ['Sports & Outdoors', 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=900&q=85', ['Fitness', 'Outdoor', 'Sportswear'], false],
  ['Books & Stationery', 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=900&q=85', ['Books', 'Office supplies', 'School supplies'], false],
  ['Automotive', 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=900&q=85', ['Car accessories', 'Motorcycle accessories', 'Tools'], false],
  ['Health & Wellness', 'https://images.unsplash.com/photo-1505751172876-fa1923c5c528?w=900&q=85', ['Wellness', 'Personal care', 'Fitness accessories'], false],
  ['Art, Crafts & Gifts', 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?w=900&q=85', ['Handmade', 'Craft supplies', 'Gift items'], false],
];

const products = [
  { category: 'Phones & Tablets', subCategory: 'Smartphones', brand: 'Nova', title: 'Nova Smartphone 128GB', price: 285000, stockCount: 8, image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=1000&q=85', description: 'A modern smartphone with a generous storage capacity, bright display and dependable everyday performance.' },
  { category: 'Phones & Tablets', subCategory: 'Phone accessories', brand: 'VoltPro', title: '20,000mAh Fast Charge Power Bank', price: 24500, stockCount: 26, image: 'https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=1000&q=85', description: 'Portable high-capacity charging for compatible phones and everyday devices.' },
  { category: 'Computers & Accessories', subCategory: 'Mice', brand: 'ClickTech', title: 'Wireless Ergonomic Mouse', price: 8500, stockCount: 42, image: 'https://images.unsplash.com/photo-1527814050087-3793815479db?w=1000&q=85', description: 'A comfortable wireless mouse for work, study and everyday computer use.' },
  { category: 'Electronics', subCategory: 'Audio', brand: 'SoundWave', title: 'Wireless Bluetooth Headphones', price: 28900, stockCount: 18, image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=1000&q=85', description: 'Over-ear wireless headphones designed for music, calls and daily listening.' },
  { category: 'Electronics', subCategory: 'Wearables', brand: 'TimeCraft', title: 'Minimal Classic Wristwatch', price: 37500, stockCount: 12, image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=1000&q=85', description: 'A versatile everyday wristwatch with a clean, classic design.' },
  { category: 'Fashion', subCategory: 'Bags', brand: 'UrbanCarry', title: 'Everyday Structured Handbag', price: 32000, stockCount: 14, image: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=1000&q=85', description: 'A practical structured handbag with room for everyday essentials.' },
  { category: 'Fashion', subCategory: 'Shoes', brand: 'Stride', title: 'Lifestyle Running Sneakers', price: 42000, stockCount: 20, image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=1000&q=85', description: 'Comfortable everyday sneakers for casual wear and light activity.' },
  { category: 'Fashion', subCategory: 'Accessories', brand: 'Sunline', title: 'Classic UV Protection Sunglasses', price: 12500, stockCount: 28, image: 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=1000&q=85', description: 'A timeless sunglasses style for sunny days and everyday outfits.' },
  { category: 'Beauty & Personal Care', subCategory: 'Skincare', brand: 'PureGlow', title: 'Daily Skincare Essentials Set', price: 18500, stockCount: 30, image: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=1000&q=85', description: 'A coordinated skincare set for a simple daily personal-care routine.' },
  { category: 'Beauty & Personal Care', subCategory: 'Fragrance', brand: 'ScentHouse', title: 'Signature Eau de Parfum', price: 39500, stockCount: 9, image: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=1000&q=85', description: 'A refined fragrance presented in an elegant bottle.' },
  { category: 'Home & Kitchen', subCategory: 'Appliances', brand: 'DailyKitchen', title: 'Premium Coffee Maker', price: 89500, stockCount: 7, image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1000&q=85', description: 'A convenient coffee maker for your home or office kitchen.' },
  { category: 'Furniture & Decor', subCategory: 'Living room', brand: 'NestHome', title: 'Modern Accent Lounge Chair', price: 245000, stockCount: 4, image: 'https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?w=1000&q=85', description: 'A statement lounge chair designed to bring comfort and character to a living space.' },
  { category: 'Home & Kitchen', subCategory: 'Decor', brand: 'NestHome', title: 'Decorative Ceramic Vase', price: 14500, stockCount: 25, image: 'https://images.unsplash.com/photo-1578500494198-246f612d3b3d?w=1000&q=85', description: 'A decorative ceramic vase for shelves, tables and interior styling.' },
  { category: 'Sports & Outdoors', subCategory: 'Fitness', brand: 'ActiveLife', title: 'Adjustable Dumbbell Set', price: 67500, stockCount: 8, image: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=1000&q=85', description: 'A practical strength-training set for a home workout space.' },
  { category: 'Sports & Outdoors', subCategory: 'Accessories', brand: 'ActiveLife', title: 'Insulated Sports Water Bottle', price: 9500, stockCount: 32, image: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=1000&q=85', description: 'A reusable bottle for hydration at work, school or during exercise.' },
  { category: 'Books & Stationery', subCategory: 'Books', brand: 'ReadWell', title: 'Personal Development Hardcover', price: 7800, stockCount: 40, image: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=1000&q=85', description: 'An inspiring hardcover read for learning and personal development.' },
  { category: 'Computers & Accessories', subCategory: 'Accessories', brand: 'DeskMate', title: 'Laptop Sleeve and Organizer', price: 16500, stockCount: 19, image: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=1000&q=85', description: 'A protective laptop sleeve with space for everyday accessories.' },
  { category: 'Home & Kitchen', subCategory: 'Lighting', brand: 'Luma', title: 'Contemporary Table Lamp', price: 28500, stockCount: 11, image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=1000&q=85', description: 'A contemporary table lamp for bedside tables, desks and living spaces.' },
  { category: 'Baby, Kids & Toys', subCategory: 'Toys', brand: 'LittleSteps', title: 'Creative Building Blocks Set', price: 14200, stockCount: 17, image: 'https://images.unsplash.com/photo-1587654780291-39c9404d746b?w=1000&q=85', description: 'A colourful building-block set for creative play and learning.' },
  { category: 'Automotive', subCategory: 'Accessories', brand: 'RoadMate', title: 'Car Care and Cleaning Kit', price: 21800, stockCount: 13, image: 'https://images.unsplash.com/photo-1607860108855-64acf2078ed9?w=1000&q=85', description: 'A handy collection of car-care essentials for routine cleaning.' },
  { category: 'Supermarket', subCategory: 'Household supplies', brand: 'HomeBasics', title: 'Reusable Food Storage Set', price: 11800, stockCount: 35, image: 'https://images.unsplash.com/photo-1608686207856-001b95cf60ca?w=1000&q=85', description: 'Reusable food containers to help organise kitchen storage.' },
  { category: 'Art, Crafts & Gifts', subCategory: 'Gift items', brand: 'GiftStudio', title: 'Curated Gift Box', price: 19500, stockCount: 10, image: 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?w=1000&q=85', description: 'A thoughtfully arranged gift box for celebrations and special moments.' },
  { category: 'Health & Wellness', subCategory: 'Fitness accessories', brand: 'WellLife', title: 'Yoga and Exercise Mat', price: 17500, stockCount: 21, image: 'https://images.unsplash.com/photo-1592432678016-e910b452f9a2?w=1000&q=85', description: 'A supportive exercise mat for stretching, yoga and home workouts.' },
  { category: 'Fashion', subCategory: 'Women', brand: 'Loom & Thread', title: 'Modern Casual Outfit', price: 27500, stockCount: 16, image: 'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=1000&q=85', description: 'A versatile casual outfit designed for everyday styling.' },
];

const slugify = value => String(value).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 42);
const deliveryOptions = {
  courier: { enabled: true, fee: 3500 },
  dispatchRider: { enabled: true, fee: 1800 },
  pickup: { enabled: true, fee: 0 },
  doorstep: { enabled: true, fee: 2500 },
};

const policyData = [
  { type: 'terms', sections: [
    { title: 'Using Vendo', description: 'Vendo is an online marketplace that connects customers with independent sellers. You must provide accurate information, keep your account secure and use the marketplace lawfully.' },
    { title: 'Orders and payment', description: 'Product prices, stock and delivery options are displayed by sellers and may change. At this stage, checkout supports cash on delivery. An order is a request to purchase and must be confirmed and fulfilled by the relevant seller.' },
    { title: 'Seller responsibility', description: 'Sellers are responsible for the accuracy of their listings, product quality, stock availability, fulfilment and customer communication.' },
    { title: 'Marketplace conduct', description: 'Do not misuse the platform, attempt unauthorised access, post unlawful or misleading content, or interfere with another user’s account or transactions.' },
    { title: 'Updates', description: 'Vendo may update these terms as marketplace features and operational requirements change. Continued use after an update constitutes acceptance of the revised terms.' },
  ]},
  { type: 'privacy', sections: [
    { title: 'Information we collect', description: 'Vendo stores account details, contact information, order details, shop information, product listings and messages submitted through the contact form.' },
    { title: 'How information is used', description: 'Information is used to operate accounts, display shops and products, process orders, support customers and sellers, prevent abuse and improve marketplace services.' },
    { title: 'Sharing', description: 'Order information needed to fulfil a purchase is shared with the relevant seller. Vendo does not display private account credentials publicly.' },
    { title: 'Security and retention', description: 'We use reasonable technical and organisational measures to protect marketplace information. No online service can guarantee absolute security.' },
    { title: 'Your choices', description: 'Keep your account details accurate and contact Vendo through the contact form if you have a question about your information.' },
  ]},
  { type: 'return', sections: [
    { title: 'Before ordering', description: 'Review the product description, photos, condition, price and seller details before placing an order. Contact the seller if you need clarification.' },
    { title: 'Requesting a return', description: 'If an item is damaged, incorrect or materially different from its listing, contact the seller promptly and provide your order reference and supporting details.' },
    { title: 'Review and resolution', description: 'Return and refund requests are reviewed according to the product listing, order status and applicable consumer protection requirements. Keep the item and packaging available while a request is being reviewed.' },
    { title: 'Exceptions', description: 'Some products may have reasonable hygiene, safety or condition-related return restrictions where permitted by law. Sellers must state relevant conditions clearly before purchase.' },
  ]},
  { type: 'support', sections: [
    { title: 'How to reach support', description: 'Use the Contact Us form and include your name, email address and a clear description of the issue. Include an order reference where relevant.' },
    { title: 'Order support', description: 'For order questions, first review your order details and contact the seller where appropriate. Vendo support can assist with marketplace-related issues and escalations.' },
    { title: 'Account safety', description: 'Never share your password, one-time passcodes or payment card details in a support message.' },
  ]},
];

try {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');
  await connectDB();

  const sellers = await Seller.find({ email: { $in: sellerEmails }, isBanned: { $ne: true } }).sort({ createdAt: 1 });
  if (!sellers.length) throw new Error('No matching seller accounts were found. Set VENDO_SELLER_EMAILS to existing seller account emails.');

  let productCount = 0;
  const allSeededIds = [];
  const storefronts = [];

  for (const seller of sellers) {
    const firstShop = String(seller.shopName || seller.shops?.[0] || '').trim();
    if (!firstShop) continue;
    const existingNames = [
      firstShop,
      ...(seller.shops || []).filter(name => String(name).trim() && String(name).trim() !== firstShop),
      ...(seller.shopProfiles || []).map(profile => profile.name).filter(name => String(name).trim() && String(name).trim() !== firstShop),
    ];
    const shopNames = [...new Set(existingNames.map(name => String(name).trim()))].slice(0, 2);
    if (shopNames.length < 2) shopNames.push(`${firstShop} Finds`);

    const existingProfiles = Array.isArray(seller.shopProfiles) ? [...seller.shopProfiles] : [];
    const profiles = [];
    for (let index = 0; index < shopNames.length; index += 1) {
      const name = shopNames[index];
      let profile = existingProfiles.find(item => item.name.toLowerCase() === name.toLowerCase());
      if (!profile) {
        const base = slugify(name);
        let slug = `${base}-${String(seller._id).slice(-6)}-${index + 1}`;
        let suffix = 1;
        while (await Seller.exists({ _id: { $ne: seller._id }, 'shopProfiles.slug': slug })) {
          suffix += 1;
          slug = `${base}-${String(seller._id).slice(-6)}-${index + 1}-${suffix}`;
        }
        profile = { name, slug, deliveryOptions };
      } else {
        profile.deliveryOptions = profile.deliveryOptions || deliveryOptions;
      }
      profiles.push(profile);
      storefronts.push({ seller: seller.email, shopName: name, slug: profile.slug });
    }

    seller.shopProfiles = profiles;
    seller.shops = shopNames;
    await seller.save();

    for (let shopIndex = 0; shopIndex < 2; shopIndex += 1) {
      const shopName = shopNames[shopIndex];
      for (let i = 0; i < products.length; i += 1) {
        const item = products[(i + shopIndex * 7) % products.length];
        const doc = await Product.findOneAndUpdate(
          { seller: shopName, title: item.title },
          { $set: {
            ...item,
            seller: shopName,
            image2: '',
            image3: '',
            published: true,
            featured: i < 8,
            todaysDeal: i % 4 === 0,
            refundable: true,
            shippingType: 'free',
            Product_Condition: 'New',
            Location: 'Nigeria',
            minQty: 1,
            unit: 'piece',
            Tags: [item.category, item.subCategory, 'Vendo demo'],
          } },
          { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
        );
        productCount += 1;
        allSeededIds.push(String(doc._id));
      }
    }
  }

  for (let i = 0; i < categoryData.length; i += 1) {
    const [name, img, items, featured] = categoryData[i];
    await Category.findOneAndUpdate(
      { name },
      { $set: { name, img, icon: '', cols: [{ title: name, items }], order: i, level: 0, featured, hot: i < 6 } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  }

  const uniqueIds = [...new Set(allSeededIds)];
  const flashEnd = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();
  const flashDeals = [0, 1, 2].map((group, index) => ({
    id: index + 1,
    img: [
      'https://images.unsplash.com/photo-1607082349566-187342175e2f?w=1600&q=85',
      'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1600&q=85',
      'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=1600&q=85',
    ][index],
    end: flashEnd,
    discountPercent: [10, 15, 20][index],
    products: uniqueIds.slice(group * 4, group * 4 + 4).map(productId => ({ productId })),
  }));
  await FlashSale.findOneAndUpdate(
    {},
    { $set: { bannerImage: 'https://images.unsplash.com/photo-1607082349566-187342175e2f?w=1600&q=85', deals: flashDeals } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  await Home.findOneAndUpdate(
    {},
    { $set: {
      headlineBanner: [
        { text: 'Welcome to Vendo — discover products and shop independent businesses.' },
        { text: 'Find something you love. Explore shops and products across Vendo.' },
        { text: 'Selling on Vendo? Create your shop and reach new customers.' },
      ],
      heroBanners: [
        'https://images.unsplash.com/photo-1607082349566-187342175e2f?w=1800&q=85',
        'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1800&q=85',
        'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=1800&q=85',
      ],
      flashDealBanner: 'https://images.unsplash.com/photo-1607082349566-187342175e2f?w=1600&q=85',
      flashDealEnd: flashEnd,
      hotCategories: categoryData.slice(0, 6).map(([name, img]) => ({ name, img })),
      featuredCategories: categoryData.filter(item => item[3]).map(([name, img]) => ({ name, img })),
      promotionBanners: [
        { img: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1200&q=85', alt: 'Explore fashion on Vendo' },
        { img: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=1200&q=85', alt: 'Explore technology on Vendo' },
      ],
      allProducts: uniqueIds.slice(0, 60),
    } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  for (const policy of policyData) {
    await Policy.findOneAndUpdate({ type: policy.type }, { $set: policy }, { upsert: true, new: true, setDefaultsOnInsert: true });
  }

  console.log('VENDO_MARKETPLACE_SEED=' + JSON.stringify({
    sellers: sellers.length,
    shops: storefronts.length,
    productsCreatedOrUpdated: productCount,
    categories: categoryData.length,
    flashSaleDeals: flashDeals.length,
    policies: policyData.length,
    storefronts,
  }));
} catch (error) {
  console.error('Marketplace seed failed:', error.message || error.name);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect().catch(() => {});
}
