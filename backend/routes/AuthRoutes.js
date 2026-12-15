import express from 'express';
import { 
  login, 
  loginAdmin, 
  loginUser, 
  loginSeller, 
  registerUser, 
  registerSeller,
  getBootstrapStatus,
  registerFirstAdmin,
  updateProfile, 
  changePassword,
  getUserProfile,
  updateAvatar,
  addAddress,
  updateAddress,
  deleteAddress,
  changeEmailWithPassword,
  deleteAccount,
} from '../controllers/AuthController.js';
import { verifyToken } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';

const router = express.Router();

// Auth routes
router.get('/bootstrap-status', getBootstrapStatus);
router.post('/register/first-admin', rateLimit({ windowMs: 60 * 60 * 1000, max: 3 }), registerFirstAdmin);
router.post('/login', rateLimit({ windowMs: 15 * 60 * 1000, max: 10, message: 'Too many login attempts. Try again later.' }),           login);
router.post('/login/admin', rateLimit({ windowMs: 15 * 60 * 1000, max: 10, message: 'Too many login attempts. Try again later.' }),     loginAdmin);
router.post('/login/user', rateLimit({ windowMs: 15 * 60 * 1000, max: 10, message: 'Too many login attempts. Try again later.' }),      loginUser);
router.post('/login/seller', rateLimit({ windowMs: 15 * 60 * 1000, max: 10, message: 'Too many login attempts. Try again later.' }),    loginSeller);
router.post('/register', rateLimit({ windowMs: 60 * 60 * 1000, max: 8 }),        registerUser);
router.post('/register/seller', rateLimit({ windowMs: 60 * 60 * 1000, max: 5 }), registerSeller);

// Profile routes
router.get('/profile',          verifyToken, getUserProfile);
router.put('/update-profile',   verifyToken, updateProfile);
router.put('/update-avatar',    verifyToken, updateAvatar);
router.put('/change-password',  verifyToken, changePassword);

// Address routes
router.post('/address',              verifyToken, addAddress);
router.put('/address/:addressId',    verifyToken, updateAddress);
router.delete('/address/:addressId', verifyToken, deleteAddress);

// Email change route
router.put('/change-email', verifyToken, changeEmailWithPassword);

// Delete account route
router.delete('/account', verifyToken, deleteAccount);

export default router;