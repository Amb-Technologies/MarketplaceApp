import jwt from 'jsonwebtoken';
import Seller from '../models/Seller.js';
import User from '../models/User.js';

const JWT_ISSUER = 'marketplace-api';
const JWT_AUDIENCE = 'marketplace-client';

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters.');
  }
  return secret;
};

export const generateToken = (payload) => jwt.sign(payload, getJwtSecret(), {
  algorithm: 'HS256', expiresIn: '24h', issuer: JWT_ISSUER, audience: JWT_AUDIENCE,
});

export const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return res.status(401).json({ success: false, message: 'Authentication required' });
  const token = authHeader.slice(7).trim();
  if (!token) return res.status(401).json({ success: false, message: 'Authentication required' });
  try {
    req.user = jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256'], issuer: JWT_ISSUER, audience: JWT_AUDIENCE,
    });
    return next();
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
};

export const optionalToken = (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return next();
  try {
    req.user = jwt.verify(authHeader.slice(7).trim(), getJwtSecret(), {
      algorithms: ['HS256'], issuer: JWT_ISSUER, audience: JWT_AUDIENCE,
    });
  } catch { /* public endpoints remain public when optional auth is invalid */ }
  return next();
};

export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ success: false, message: 'Insufficient permissions' });
  return next();
};

export const requireAdmin = requireRole('admin');
export const requireSeller = requireRole('seller');
export const requireUser = requireRole('user');
