import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import connectDB from './config/db.js';
import productRoutes from './routes/ProductRoutes.js';
import blogRoutes from './routes/BlogRoutes.js';
import blogCategoryRoutes from './routes/BlogCategoryRoutes.js';
import contactRoutes from './routes/ContactRoutes.js';
import uploadRoutes from './routes/UploadRoutes.js';
import { fileURLToPath } from 'url';
import path from 'path';
import flashSaleRoutes from './routes/FlashSaleRoutes.js';
import homeRoutes from './routes/HomeRoutes.js';
import reviewRoutes from './routes/ReviewRoutes.js';
import brandRoutes from './routes/BrandRoutes.js';
import categoryRoutes from './routes/CategoryRoutes.js';
import authRoutes from './routes/AuthRoutes.js';
import adminManagementRoutes from './routes/AdminManagementRoutes.js';
import orderRoutes from './routes/OrderRoutes.js';
import productReviewRoutes from './routes/ProductReviewRoutes.js';
import sellerRoutes from './routes/SellerRoutes.js';
import footerRoutes from './routes/FooterRoutes.js';
import policyRoutes from './routes/PolicyRoutes.js';
import categoryDiscountRoutes from './routes/CategoryDiscountRoutes.js';
import dashboardRoutes from './routes/DashboardRoutes.js';
import wishlistRoutes from './routes/WishlistRoutes.js';
import { securityHeaders } from './middleware/securityHeaders.js';
import { rateLimit } from './middleware/rateLimit.js';
import temporarySeedRoute from './routes/TemporarySeedRoute.js';

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(securityHeaders);

const allowedOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    let developmentOrigin = false;
    if (process.env.NODE_ENV !== 'production' && origin) {
      try {
        const parsedOrigin = new URL(origin);
        developmentOrigin =
          ['http:', 'https:'].includes(parsedOrigin.protocol) &&
          ['localhost', '127.0.0.1'].includes(parsedOrigin.hostname);
      } catch {
        developmentOrigin = false;
      }
    }
    if (allowedOrigins.includes(origin) || developmentOrigin) return callback(null, true);
    return callback(new Error('Origin not allowed by CORS'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 600,
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));

// Liveness endpoint does not depend on MongoDB.
app.get('/health', (req, res) => res.json({ service: 'Vendo API', status: 'online' }));

app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
    return next();
  } catch (error) {
    console.error('Database unavailable:', {
      name: error?.name || 'ConnectionError',
      code: error?.code ?? null,
      codeName: error?.codeName ?? null,
      message: error?.message || 'No error message supplied',
    });
    return res.status(503).json({ success: false, message: 'Database temporarily unavailable' });
  }
});

app.get('/api/health', (req, res) => res.json({ success: true, service: 'Vendo API', status: 'ok', database: 'connected' }));

app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, max: 300 }));
app.use('/uploads', express.static(path.join(__dirname, 'src/uploads'), {
  dotfiles: 'deny', index: false, maxAge: '7d', immutable: true,
}));

app.use('/api/products', productRoutes);
app.use('/api/blogs', blogRoutes);
app.use('/api/blog-categories', blogCategoryRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/flash-sale', flashSaleRoutes);
app.use('/api/home', homeRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/brands', brandRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/manage', adminManagementRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/product-reviews', productReviewRoutes);
app.use('/api/sellers', sellerRoutes);
app.use('/api/footer', footerRoutes);
app.use('/api/policy', policyRoutes);
app.use('/api/category-discounts', categoryDiscountRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/temporary-seed', temporarySeedRoute);

app.get('/', (req, res) => res.json({ service: 'Vendo API', status: 'online' }));

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err?.name === 'MulterError') return res.status(400).json({ success: false, message: 'Invalid upload request' });
  if (err?.message === 'Origin not allowed by CORS') return res.status(403).json({ success: false, message: 'Origin not allowed' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ success: false, message: 'Request body too large' });
  console.error('API error:', err?.name || 'Error');
  return res.status(500).json({ success: false, message: 'Internal server error' });
});

if (process.env.VERCEL !== '1') {
  app.listen(port, () => console.log(`Server started on port ${port}`));
}

export default app;
