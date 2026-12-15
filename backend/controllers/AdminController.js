import bcrypt from 'bcryptjs';
import Admin  from '../models/Admin.js';
import User   from '../models/User.js';
import Seller from '../models/Seller.js';
import Product from '../models/Product.js';

const hash = (pw) => bcrypt.hash(pw, 10);



// ADMINS
export const getAdmins = async (req, res) => {
  try {
    const admins = await Admin.find().select('-password').sort({ createdAt: -1 });
    res.json({ success: true, data: admins });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

export const createAdmin = async (req, res) => {
  try {
    const { fullName, email, phone, password, avatar } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPhone = String(phone || '').trim();
    if (!fullName?.trim() || !cleanEmail || !cleanPhone || !password)
      return res.status(400).json({ success: false, message: 'Name, email, phone, and password are required' });
    if (String(password).length < 8)
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' });
    const [adminExists, userExists, sellerExists] = await Promise.all([
      Admin.exists({ email: cleanEmail }),
      User.exists({ email: cleanEmail }),
      Seller.exists({ email: cleanEmail }),
    ]);
    if (adminExists || userExists || sellerExists)
      return res.status(409).json({ success: false, message: 'Email is already registered to another account' });
    const admin = await Admin.create({ fullName: fullName.trim(), email: cleanEmail, phone: cleanPhone, password: await hash(password), avatar: avatar || '' });
    res.status(201).json({ success: true, data: { ...admin.toObject(), password: undefined } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

export const updateAdmin = async (req, res) => {
  try {
    const { password, ...rest } = req.body;
    if (password) rest.password = await hash(password);
    const admin = await Admin.findByIdAndUpdate(req.params.id, rest, { new: true }).select('-password');
    if (!admin) return res.status(404).json({ success: false, message: 'Admin not found' });
    res.json({ success: true, data: admin });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

export const deleteAdmin = async (req, res) => {
  try {
    await Admin.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Admin deleted' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};




// USERS
export const getUsers = async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.json({ success: true, data: users });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

export const createUser = async (req, res) => {
  try {
    const { fullName, email, phone, password, avatar } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPhone = String(phone || '').trim();
    if (!String(fullName || '').trim() || !password || (!cleanEmail && !cleanPhone))
      return res.status(400).json({ success: false, message: 'Name, password, and an email or phone number are required' });
    if (String(password).length < 8)
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' });
    if (cleanEmail) {
      const [userExists, sellerExists, adminExists] = await Promise.all([
        User.exists({ email: cleanEmail }), Seller.exists({ email: cleanEmail }), Admin.exists({ email: cleanEmail }),
      ]);
      if (userExists || sellerExists || adminExists)
        return res.status(409).json({ success: false, message: 'Email is already registered to another account' });
    }
    const user = await User.create({
      fullName: String(fullName).trim(), email: cleanEmail, phone: cleanPhone,
      password: await hash(password), avatar: avatar || '',
    });
    res.status(201).json({ success: true, data: { ...user.toObject(), password: undefined } });
  } catch (err) {
    console.error('Unable to create customer:', err?.name, err?.code);
    res.status(500).json({ success: false, message: 'Unable to create customer' });
  }
};

export const updateUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    const { fullName, email, phone, avatar, password, verificationStatus, isBanned } = req.body || {};
    if (fullName !== undefined) {
      if (!String(fullName).trim()) return res.status(400).json({ success: false, message: 'Name is required' });
      user.fullName = String(fullName).trim();
    }
    if (email !== undefined) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (cleanEmail) {
        const [otherUser, seller, admin] = await Promise.all([
          User.exists({ _id: { $ne: user._id }, email: cleanEmail }),
          Seller.exists({ email: cleanEmail }), Admin.exists({ email: cleanEmail }),
        ]);
        if (otherUser || seller || admin)
          return res.status(409).json({ success: false, message: 'Email is already registered to another account' });
      }
      user.email = cleanEmail;
    }
    if (phone !== undefined) user.phone = String(phone || '').trim();
    if (avatar !== undefined) user.avatar = String(avatar || '');
    if (verificationStatus !== undefined) {
      if (!['verified', 'unverified'].includes(verificationStatus))
        return res.status(400).json({ success: false, message: 'Invalid verification status' });
      user.verificationStatus = verificationStatus;
    }
    if (isBanned !== undefined) user.isBanned = !!isBanned;
    if (password) {
      if (String(password).length < 8)
        return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' });
      user.password = await hash(password);
    }
    await user.save();
    res.json({ success: true, data: await User.findById(user._id).select('-password') });
  } catch (err) {
    console.error('Unable to update customer:', err?.name, err?.code);
    res.status(500).json({ success: false, message: 'Unable to update customer' });
  }
};

export const deleteUser = async (req, res) => {
  try {
    await User.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'User deleted' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

export const bulkDeleteUsers = async (req, res) => {
  try {
    const { ids } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0)
      return res.status(400).json({ success: false, message: 'No user ids provided' });
    await User.deleteMany({ _id: { $in: ids } });
    res.json({ success: true, message: 'Users deleted successfully' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

export const banUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    user.isBanned = !user.isBanned;
    await user.save();
    res.json({ success: true, data: user });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

export const setUserVerification = async (req, res) => {
  try {
    const { status } = req.body;
    if (!['verified', 'unverified'].includes(status))
      return res.status(400).json({ success: false, message: 'Invalid status' });
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { verificationStatus: status },
      { new: true }
    ).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, data: user });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};





// SELLERS
export const getSellers = async (req, res) => {
  try {
    const { verified } = req.query;
    const filter = verified === 'true'
      ? { isVerified: true }
      : verified === 'false'
      ? { $or: [{ isVerified: false }, { isVerified: { $exists: false } }] }
      : {};
    const sellers = await Seller.find(filter).select('-password').sort({ createdAt: -1 }).lean();
    const data = await Promise.all(sellers.map(async (seller) => {
      const shops = Array.isArray(seller.shops) && seller.shops.length
        ? seller.shops
        : [seller.shopName].filter(Boolean);
      const productCount = shops.length ? await Product.countDocuments({ seller: { $in: shops } }) : 0;
      return { ...seller, shops, productCount };
    }));
    res.json({ success: true, data });
  } catch (err) {
    console.error('Unable to load admin seller records:', err?.name, err?.code);
    res.status(500).json({ success: false, message: 'Unable to retrieve sellers' });
  }
};

export const approveSeller = async (req, res) => {
  try {
    const { isVerified } = req.body;
    const seller = await Seller.findByIdAndUpdate(
      req.params.id,
      { isVerified: !!isVerified },
      { new: true }
    ).select('-password');
    if (!seller) return res.status(404).json({ success: false, message: 'Seller not found' });
    res.json({ success: true, data: seller });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

export const createSeller = async (req, res) => {
  try {
    const { fullName, shopName, email, phone, password, avatar, address } = req.body;
    if (!fullName || !shopName || !email || !phone || !password)
      return res.status(400).json({ success: false, message: 'All fields required' });
    const cleanEmail = String(email).trim().toLowerCase();
    const cleanShopName = String(shopName).trim().replace(/\\s+/g, ' ');
    if (String(password).length < 8)
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' });
    if (cleanShopName.length < 2 || cleanShopName.length > 80)
      return res.status(400).json({ success: false, message: 'Shop name must be between 2 and 80 characters' });
    const [sellerExists, userExists, adminExists] = await Promise.all([
      Seller.exists({ email: cleanEmail }), User.exists({ email: cleanEmail }), Admin.exists({ email: cleanEmail }),
    ]);
    if (sellerExists || userExists || adminExists)
      return res.status(409).json({ success: false, message: 'Email is already registered to another account' });
    const seller = await Seller.create({ fullName: fullName.trim(), shopName: cleanShopName, shops: [cleanShopName], email: cleanEmail, phone: phone.trim(), address: String(address || '').trim(), password: await hash(password), avatar: avatar || '' });
    res.status(201).json({ success: true, data: { ...seller.toObject(), password: undefined } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

export const updateSeller = async (req, res) => {
  try {
    const seller = await Seller.findById(req.params.id);
    if (!seller) return res.status(404).json({ success: false, message: 'Seller not found' });
    const { password, shopName, fullName, email, phone, address, avatar, isVerified, isBanned } = req.body || {};
    if (fullName !== undefined) seller.fullName = String(fullName).trim();
    if (email !== undefined) {
      const cleanEmail = String(email).trim().toLowerCase();
      if (!cleanEmail) return res.status(400).json({ success: false, message: 'Email is required' });
      const [sellerEmail, userEmail, adminEmail] = await Promise.all([
        Seller.exists({ _id: { $ne: seller._id }, email: cleanEmail }),
        User.exists({ email: cleanEmail }),
        Admin.exists({ email: cleanEmail }),
      ]);
      if (sellerEmail || userEmail || adminEmail)
        return res.status(409).json({ success: false, message: 'Email is already in use by another account' });
      seller.email = cleanEmail;
    }
    if (phone !== undefined) seller.phone = String(phone).trim();
    if (address !== undefined) seller.address = String(address || '').trim();
    if (avatar !== undefined) seller.avatar = String(avatar || '');
    if (isVerified !== undefined) seller.isVerified = !!isVerified;
    if (isBanned !== undefined) seller.isBanned = !!isBanned;
    if (password) {
      if (String(password).length < 8)
        return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' });
      seller.password = await hash(password);
    }
    let renamedShop = null;
    if (shopName !== undefined) {
      const nextName = String(shopName).trim().replace(/\s+/g, ' ');
      if (nextName.length < 2 || nextName.length > 80)
        return res.status(400).json({ success: false, message: 'Shop name must be between 2 and 80 characters' });
      const currentName = seller.shopName;
      const shops = Array.isArray(seller.shops) && seller.shops.length ? [...seller.shops] : [currentName];
      if (shops.some(name => name.toLowerCase() === nextName.toLowerCase() && name !== currentName))
        return res.status(409).json({ success: false, message: 'This seller already has a shop with that name' });
      if (nextName !== currentName) {
        seller.shops = shops.map(name => name === currentName ? nextName : name);
        seller.shopName = nextName;
        renamedShop = { from: currentName, to: nextName };
      } else if (!seller.shops.length) {
        seller.shops = [currentName];
      }
    }
    await seller.save();
    if (renamedShop?.from) {
      await Product.updateMany({ seller: renamedShop.from }, { $set: { seller: renamedShop.to } });
    }
    const safeSeller = await Seller.findById(seller._id).select('-password');
    res.json({ success: true, data: safeSeller });
  } catch (err) {
    console.error('Unable to update seller:', err?.name, err?.code);
    res.status(500).json({ success: false, message: 'Unable to update seller' });
  }
};

export const deleteSeller = async (req, res) => {
  try {
    await Seller.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Seller deleted' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

export const bulkDeleteSellers = async (req, res) => {
  try {
    const { ids } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0)
      return res.status(400).json({ success: false, message: 'No seller ids provided' });
    await Seller.deleteMany({ _id: { $in: ids } });
    res.json({ success: true, message: 'Sellers deleted successfully' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

export const banSeller = async (req, res) => {
  try {
    const seller = await Seller.findById(req.params.id).select('-password');
    if (!seller) return res.status(404).json({ success: false, message: 'Seller not found' });
    seller.isBanned = !seller.isBanned;
    await seller.save();
    return res.json({ success: true, data: seller });
  } catch {
    return res.status(500).json({ success: false, message: 'Unable to update seller status' });
  }
};
