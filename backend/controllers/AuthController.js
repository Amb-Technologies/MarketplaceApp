import bcrypt from 'bcryptjs';
import { timingSafeEqual } from 'node:crypto';
import Admin  from '../models/Admin.js';
import User   from '../models/User.js';
import Seller from '../models/Seller.js';
import Product from '../models/Product.js';
import { generateToken } from '../middleware/auth.js';

// ROLE-SPECIFIC LOGIN HELPER
const loginAs = (allowedRole) => async (req, res) => {
  try {
    const { email: identifier, password } = req.body;
    if (!identifier || !password)
      return res.status(400).json({ success: false, message: 'Email/phone and password required' });

    let account = null;
    const role  = allowedRole;

    if (role === 'admin') {
      account = await Admin.findOne({ email: identifier });
    } else if (role === 'seller') {
      account = await Seller.findOne({ $or: [{ email: identifier }, { phone: identifier }] });
    } else if (role === 'user') {
      account = await User.findOne({ $or: [{ email: identifier }, { phone: identifier }] });
    }

    if (!account)
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    if ((role === 'seller' || role === 'user') && account.isBanned)
      return res.status(403).json({ success: false, message: 'This seller account has been suspended. Contact marketplace support.' });

    const isMatch = await bcrypt.compare(password, account.password);
    if (!isMatch)
      return res.status(401).json({ success: false, message: 'Invalid credentials' });

    const payload = {
      id: account._id.toString(),
      role,
      email: account.email || '',
      fullName: account.fullName,
      phone: account.phone || '',
      avatar: account.avatar || '',
      ...(role === 'seller' && { shopName: account.shopName }),
    };
    const token = generateToken(payload);

    return res.json({
      success: true,
      token,
      role,
      user: {
        id: account._id.toString(),
        fullName: account.fullName,
        email: account.email || '',
        phone: account.phone || '',
        avatar: account.avatar || '',
        ...(role === 'seller' && { shopName: account.shopName }),
      },
    });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

export const loginAdmin  = loginAs('admin');
export const loginUser   = loginAs('user');
export const loginSeller = loginAs('seller');

// UNIFIED LOGIN
export const login = async (req, res) => {
  try {
    const { email: identifier, password } = req.body;
    if (!identifier || !password)
      return res.status(400).json({ success: false, message: 'Email/phone and password required' });

    let account = null;
    let role    = null;

    const admin = await Admin.findOne({ email: identifier });
    if (admin) { account = admin; role = 'admin'; }

    if (!account) {
      const seller = await Seller.findOne({ $or: [{ email: identifier }, { phone: identifier }] });
      if (seller) { account = seller; role = 'seller'; }
    }

    if (!account) {
      const user = await User.findOne({ $or: [{ email: identifier }, { phone: identifier }] });
      if (user) { account = user; role = 'user'; }
    }

    if (!account)
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    if ((role === 'seller' || role === 'user') && account.isBanned)
      return res.status(403).json({ success: false, message: 'This account has been suspended. Contact marketplace support.' });

    const isMatch = await bcrypt.compare(password, account.password);
    if (!isMatch)
      return res.status(401).json({ success: false, message: 'Invalid credentials' });

    const payload = {
      id: account._id.toString(),
      role,
      email: account.email || '',
      fullName: account.fullName,
      phone: account.phone || '',
      avatar: account.avatar || '',
      ...(role === 'seller' && { shopName: account.shopName }),
    };
    const token = generateToken(payload);

    return res.json({
      success: true,
      token,
      role,
      user: {
        id: account._id.toString(),
        fullName: account.fullName,
        email: account.email || '',
        phone: account.phone || '',
        avatar: account.avatar || '',
        ...(role === 'seller' && { shopName: account.shopName }),
      },
    });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// First-admin bootstrap is permanently closed after the first successful admin account.
export const getBootstrapStatus = async (req, res) => {
  try {
    const adminExists = await Admin.exists({});
    return res.json({ success: true, setupRequired: !adminExists });
  } catch (err) {
    console.error('Bootstrap status check failed:', err?.name, err?.code);
    return res.status(503).json({ success: false, message: 'Account setup status is temporarily unavailable' });
  }
};

export const registerFirstAdmin = async (req, res) => {
  let claimedLock = false;
  try {
    const { fullName, email, phone, password } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPhone = String(phone || '').trim();
    if (!fullName?.trim() || !cleanEmail || !cleanPhone || !password)
      return res.status(400).json({ success: false, message: 'Name, email, phone, and password are required' });
    if (String(password).length < 8)
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' });
    const expectedSetupKey = process.env.ADMIN_BOOTSTRAP_SECRET || '';
    const suppliedSetupKey = String(req.body?.setupKey || '');
    if (Buffer.byteLength(expectedSetupKey, 'utf8') < 32)
      return res.status(503).json({ success: false, message: 'Initial administrator setup has not been secured by the site owner yet.' });
    const expectedKeyBuffer = Buffer.from(expectedSetupKey, 'utf8');
    const suppliedKeyBuffer = Buffer.from(suppliedSetupKey, 'utf8');
    if (expectedKeyBuffer.length !== suppliedKeyBuffer.length || !timingSafeEqual(expectedKeyBuffer, suppliedKeyBuffer))
      return res.status(403).json({ success: false, message: 'Invalid administrator setup key' });
    if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET, 'utf8') < 32)
      return res.status(503).json({ success: false, message: 'Authentication is not configured correctly. Please contact support.' });
    if (await Admin.exists({}) )
      return res.status(409).json({ success: false, message: 'Initial administrator has already been created' });

    // MongoDB's unique _id makes this a one-winner, cross-instance bootstrap lock.
    const locks = Admin.db.collection('system_locks');
    try {
      const prior = await locks.findOneAndUpdate(
        { _id: 'vendo-first-admin-bootstrap' },
        { $setOnInsert: { createdAt: new Date() } },
        { upsert: true, returnDocument: 'before' }
      );
      if (prior) return res.status(409).json({ success: false, message: 'Initial administrator setup has already been claimed' });
      claimedLock = true;
    } catch (lockError) {
      if (lockError?.code === 11000)
        return res.status(409).json({ success: false, message: 'Initial administrator setup is already in progress' });
      throw lockError;
    }

    if (await Admin.exists({})) {
      await locks.deleteOne({ _id: 'vendo-first-admin-bootstrap' });
      claimedLock = false;
      return res.status(409).json({ success: false, message: 'An administrator already exists' });
    }
    const identityUsed = await Promise.all([
      User.exists({ email: cleanEmail }),
      Seller.exists({ email: cleanEmail }),
      User.exists({ phone: cleanPhone }),
      Seller.exists({ phone: cleanPhone }),
    ]);
    if (identityUsed.some(Boolean)) {
      await locks.deleteOne({ _id: 'vendo-first-admin-bootstrap' });
      claimedLock = false;
      return res.status(409).json({ success: false, message: 'Email is already registered to another account' });
    }

    const admin = await Admin.create({
      fullName: fullName.trim(),
      email: cleanEmail,
      phone: cleanPhone,
      password: await bcrypt.hash(password, 12),
      avatar: '',
    });
    const user = { id: admin._id.toString(), fullName: admin.fullName, email: admin.email, phone: admin.phone, avatar: '' };
    const token = generateToken({ ...user, role: 'admin' });
    return res.status(201).json({ success: true, token, role: 'admin', user });
  } catch (err) {
    if (claimedLock) await Admin.db.collection('system_locks').deleteOne({ _id: 'vendo-first-admin-bootstrap' }).catch(() => {});
    if (err?.code === 11000)
      return res.status(409).json({ success: false, message: 'An account with these details already exists' });
    console.error('First admin registration failed:', { name: err?.name, code: err?.code, message: err?.message });
    return res.status(500).json({ success: false, message: 'Unable to create the administrator account. Please try again.' });
  }
};

// CUSTOMER SELF-REGISTRATION
export const registerUser = async (req, res) => {
  try {
    const { fullName, email, phone, password } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPhone = String(phone || '').trim();
    if (!fullName?.trim() || !password || (!cleanEmail && !cleanPhone))
      return res.status(400).json({ success: false, message: 'Name, password, and an email address or phone number are required' });
    if (String(password).length < 8)
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' });

    if (!(await Admin.exists({})))
      return res.status(403).json({ success: false, message: 'The marketplace administrator must complete initial setup before public registration opens.' });

    const checks = await Promise.all([
      cleanEmail ? User.exists({ email: cleanEmail }) : null,
      cleanPhone ? User.exists({ phone: cleanPhone }) : null,
      cleanEmail ? Admin.exists({ email: cleanEmail }) : null,
      cleanEmail ? Seller.exists({ email: cleanEmail }) : null,
      cleanPhone ? Seller.exists({ phone: cleanPhone }) : null,
      cleanPhone ? Admin.exists({ phone: cleanPhone }) : null,
    ]);
    if (checks.some(Boolean))
      return res.status(409).json({ success: false, message: 'Email or phone number is already registered' });

    const user = await User.create({
      fullName: fullName.trim(), email: cleanEmail, phone: cleanPhone,
      password: await bcrypt.hash(password, 12), avatar: '', addresses: [],
    });
    const safeUser = { id: user._id.toString(), fullName: user.fullName, email: user.email || '', phone: user.phone || '', avatar: user.avatar || '' };
    const token = generateToken({ ...safeUser, role: 'user' });
    return res.status(201).json({ success: true, token, role: 'user', user: safeUser });
  } catch (err) {
    if (err?.code === 11000)
      return res.status(409).json({ success: false, message: 'Email or phone number is already registered' });
    console.error('Customer registration failed:', { name: err?.name, code: err?.code, message: err?.message });
    return res.status(500).json({ success: false, message: 'Unable to create your account. Please try again.' });
  }
};

// SELLER SELF-REGISTRATION
export const registerSeller = async (req, res) => {
  try {
    const { fullName, shopName, email, phone, password } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPhone = String(phone || '').trim();
    if (!fullName?.trim() || !shopName?.trim() || !cleanEmail || !cleanPhone || !password)
      return res.status(400).json({ success: false, message: 'Name, shop name, email, phone, and password are required' });
    if (String(password).length < 8)
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' });

    if (!(await Admin.exists({})))
      return res.status(403).json({ success: false, message: 'The marketplace administrator must complete initial setup before public registration opens.' });

    const checks = await Promise.all([
      Seller.exists({ email: cleanEmail }),
      Seller.exists({ phone: cleanPhone }),
      Admin.exists({ email: cleanEmail }),
      User.exists({ email: cleanEmail }),
      User.exists({ phone: cleanPhone }),
      Admin.exists({ phone: cleanPhone }),
    ]);
    if (checks.some(Boolean))
      return res.status(409).json({ success: false, message: 'Email or phone number is already registered' });

    const seller = await Seller.create({
      fullName: fullName.trim(), shopName: shopName.trim(), shops: [shopName.trim()], email: cleanEmail, phone: cleanPhone,
      password: await bcrypt.hash(password, 12), avatar: '',
    });
    const safeUser = { id: seller._id.toString(), fullName: seller.fullName, email: seller.email, shopName: seller.shopName, phone: seller.phone, avatar: '' };
    const token = generateToken({ ...safeUser, role: 'seller' });
    return res.status(201).json({ success: true, token, role: 'seller', user: safeUser });
  } catch (err) {
    if (err?.code === 11000)
      return res.status(409).json({ success: false, message: 'Email or phone number is already registered' });
    console.error('Seller registration failed:', { name: err?.name, code: err?.code, message: err?.message });
    return res.status(500).json({ success: false, message: 'Unable to create your seller account. Please try again.' });
  }
};

// GET USER PROFILE — supports admin, seller, and user roles
export const getUserProfile = async (req, res) => {
  try {
    const { id, role } = req.user;

    let account = null;

    if (role === 'admin') {
      account = await Admin.findById(id).select('-password');
    } else if (role === 'seller') {
      account = await Seller.findById(id).select('-password');
    } else {
      account = await User.findById(id).select('-password');
    }

    if (!account) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }

    res.json({
      success: true,
      user: {
        id: account._id.toString(),
        fullName: account.fullName,
        email: account.email || '',
        phone: account.phone || '',
        avatar: account.avatar || '',
        ...(role === 'seller' && { shopName: account.shopName }),
        ...(role === 'user' && { addresses: account.addresses || [] }),
      }
    });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// UPDATE PROFILE (admin, user, or seller)
export const updateProfile = async (req, res) => {
  try {
    const { id, role } = req.user;
    const { fullName, phone, avatar } = req.body;

    if (!fullName || !fullName.trim())
      return res.status(400).json({ success: false, message: 'Full name is required' });

    let account;
    if (role === 'user') {
      const update = { fullName: fullName.trim(), phone: phone?.trim() || '' };
      if (avatar) update.avatar = avatar; // only touch avatar when explicitly sent
      account = await User.findByIdAndUpdate(id, update, { new: true }).select('-password');
    } else if (role === 'seller') {
      account = await Seller.findById(id);
      if (!account) return res.status(404).json({ success: false, message: 'Account not found' });
      account.fullName = fullName.trim();
      account.phone = phone?.trim() || '';
      if (avatar) account.avatar = avatar;
      if (req.body.shopName !== undefined) {
        const nextName = String(req.body.shopName || '').trim().replace(/\s+/g, ' ');
        if (nextName.length < 2 || nextName.length > 80)
          return res.status(400).json({ success: false, message: 'Shop name must be between 2 and 80 characters' });
        const currentName = account.shopName;
        const shops = Array.isArray(account.shops) && account.shops.length ? [...account.shops] : [currentName];
        if (shops.some(name => name.toLowerCase() === nextName.toLowerCase() && name !== currentName))
          return res.status(409).json({ success: false, message: 'You already own a shop with that name' });
        if (nextName !== currentName) {
          account.shops = shops.map(name => name === currentName ? nextName : name);
          account.shopName = nextName;
          await account.save();
          await Product.updateMany({ seller: currentName }, { $set: { seller: nextName } });
        }
      }
      await account.save();
      account = await Seller.findById(id).select('-password');
    } else if (role === 'admin') {
      const update = { fullName: fullName.trim(), phone: phone?.trim() || '' };
      if (avatar) update.avatar = avatar; // only touch avatar when explicitly sent
      account = await Admin.findByIdAndUpdate(id, update, { new: true }).select('-password');
    } else {
      return res.status(403).json({ success: false, message: 'Not allowed' });
    }

    if (!account)
      return res.status(404).json({ success: false, message: 'Account not found' });

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: account._id.toString(),
        fullName: account.fullName,
        email: account.email || '',
        phone: account.phone || '',
        avatar: account.avatar || '',
        ...(role === 'seller' && { shopName: account.shopName }),
      },
    });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// UPDATE AVATAR (supports admin, user, and seller)
export const updateAvatar = async (req, res) => {
  try {
    const { id, role } = req.user;
    const { avatar } = req.body;

    if (!avatar) {
      return res.status(400).json({ success: false, message: 'Avatar URL is required' });
    }

    let account;
    if (role === 'user') {
      account = await User.findByIdAndUpdate(id, { avatar }, { new: true }).select('-password');
    } else if (role === 'seller') {
      account = await Seller.findByIdAndUpdate(id, { avatar }, { new: true }).select('-password');
    } else if (role === 'admin') {
      account = await Admin.findByIdAndUpdate(id, { avatar }, { new: true }).select('-password');
    } else {
      return res.status(403).json({ success: false, message: 'Not allowed' });
    }

    if (!account) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }

    res.json({
      success: true,
      message: 'Avatar updated successfully',
      avatar: account.avatar
    });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// CHANGE PASSWORD (user or seller - admin password change managed separately)
export const changePassword = async (req, res) => {
  try {
    const { id, role } = req.user;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword)
      return res.status(400).json({ success: false, message: 'Both passwords are required' });
    if (newPassword.length < 6)
      return res.status(400).json({ success: false, message: 'New password must be at least 6 characters' });

    let account;
    if (role === 'user')        account = await User.findById(id);
    else if (role === 'seller') account = await Seller.findById(id);
    else if (role === 'admin')  account = await Admin.findById(id);
    else return res.status(403).json({ success: false, message: 'Not allowed' });

    if (!account)
      return res.status(404).json({ success: false, message: 'Account not found' });

    const isMatch = await bcrypt.compare(currentPassword, account.password);
    if (!isMatch)
      return res.status(400).json({ success: false, message: 'Current password is incorrect' });

    account.password = await bcrypt.hash(newPassword, 10);
    await account.save();

    res.json({ success: true, message: 'Password changed successfully' });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// ADD ADDRESS
export const addAddress = async (req, res) => {
  try {
    const { id } = req.user;
    const { address, postalCode, city, state, country, phone, isDefaultShipping, isDefaultBilling } = req.body;

    if (!address || !city || !state || !country) {
      return res.status(400).json({ success: false, message: 'Address, city, state, and country are required' });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const newAddress = {
      address,
      postalCode: postalCode || '',
      city,
      state,
      country,
      phone: phone || user.phone,
      isDefaultShipping: isDefaultShipping || false,
      isDefaultBilling: isDefaultBilling || false
    };

    if (newAddress.isDefaultShipping) {
      user.addresses = user.addresses.map(addr => {
        addr.isDefaultShipping = false;
        return addr;
      });
    }
    if (newAddress.isDefaultBilling) {
      user.addresses = user.addresses.map(addr => {
        addr.isDefaultBilling = false;
        return addr;
      });
    }

    user.addresses.push(newAddress);
    await user.save();

    const updatedUser = await User.findById(id).select('-password');
    
    res.json({
      success: true,
      message: 'Address added successfully',
      addresses: updatedUser.addresses || []
    });
  } catch (err) {
    console.error('Add address error:', err);
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// UPDATE ADDRESS
export const updateAddress = async (req, res) => {
  try {
    const { id } = req.user;
    const { addressId } = req.params;
    const { address, postalCode, city, state, country, phone, isDefaultShipping, isDefaultBilling } = req.body;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const addressIndex = user.addresses.findIndex(addr => addr._id.toString() === addressId);
    if (addressIndex === -1) {
      return res.status(404).json({ success: false, message: 'Address not found' });
    }

    if (isDefaultShipping === true) {
      user.addresses = user.addresses.map(addr => {
        addr.isDefaultShipping = false;
        return addr;
      });
    }
    
    if (isDefaultBilling === true) {
      user.addresses = user.addresses.map(addr => {
        addr.isDefaultBilling = false;
        return addr;
      });
    }

    user.addresses[addressIndex] = {
      _id: user.addresses[addressIndex]._id,
      address: address || user.addresses[addressIndex].address,
      postalCode: postalCode !== undefined ? postalCode : user.addresses[addressIndex].postalCode,
      city: city || user.addresses[addressIndex].city,
      state: state || user.addresses[addressIndex].state,
      country: country || user.addresses[addressIndex].country,
      phone: phone || user.addresses[addressIndex].phone,
      isDefaultShipping: isDefaultShipping !== undefined ? isDefaultShipping : user.addresses[addressIndex].isDefaultShipping,
      isDefaultBilling: isDefaultBilling !== undefined ? isDefaultBilling : user.addresses[addressIndex].isDefaultBilling
    };

    await user.save();

    const updatedUser = await User.findById(id).select('-password');
    
    res.json({
      success: true,
      message: 'Address updated successfully',
      addresses: updatedUser.addresses || []
    });
  } catch (err) {
    console.error('Update address error:', err);
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// DELETE ADDRESS
export const deleteAddress = async (req, res) => {
  try {
    const { id } = req.user;
    const { addressId } = req.params;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.addresses = user.addresses.filter(addr => addr._id.toString() !== addressId);
    await user.save();

    const updatedUser = await User.findById(id).select('-password');
    
    res.json({
      success: true,
      message: 'Address deleted successfully',
      addresses: updatedUser.addresses || []
    });
  } catch (err) {
    console.error('Delete address error:', err);
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// CHANGE EMAIL WITH PASSWORD VERIFICATION (supports user and seller)
export const changeEmailWithPassword = async (req, res) => {
  try {
    const { id, role } = req.user;
    const { newEmail, password } = req.body;

    if (!newEmail) {
      return res.status(400).json({ success: false, message: 'New email is required' });
    }
    if (!password) {
      return res.status(400).json({ success: false, message: 'Password is required to change email' });
    }

    // Check email uniqueness across both collections
    const [existingUser, existingSeller] = await Promise.all([
      User.findOne({ email: newEmail }),
      Seller.findOne({ email: newEmail }),
    ]);
    const emailTakenByOther =
      (existingUser   && existingUser._id.toString()   !== id) ||
      (existingSeller && existingSeller._id.toString() !== id);
    if (emailTakenByOther) {
      return res.status(400).json({ success: false, message: 'Email already in use' });
    }

    if (role === 'seller') {
      const seller = await Seller.findById(id);
      if (!seller) return res.status(404).json({ success: false, message: 'Seller not found' });

      const isMatch = await bcrypt.compare(password, seller.password);
      if (!isMatch) return res.status(400).json({ success: false, message: 'Incorrect password' });

      seller.email = newEmail;
      await seller.save();

      const payload = {
        id: seller._id.toString(),
        role: 'seller',
        email: seller.email,
        fullName: seller.fullName,
        shopName: seller.shopName,
        phone: seller.phone || '',
        avatar: seller.avatar || '',
      };
      const token = generateToken(payload);
      return res.json({ success: true, message: 'Email updated successfully', token, email: seller.email });
    }

    // Default: user
    const user = await User.findById(id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ success: false, message: 'Incorrect password' });

    user.email = newEmail;
    await user.save();

    const payload = {
      id: user._id.toString(),
      role: 'user',
      email: user.email,
      fullName: user.fullName,
      phone: user.phone || '',
      avatar: user.avatar || '',
    };
    const token = generateToken(payload);

    return res.json({ success: true, message: 'Email updated successfully', token, email: user.email });
  } catch (err) {
    console.error('Change email error:', err);
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// DELETE ACCOUNT — permanently removes the logged-in user from the database
export const deleteAccount = async (req, res) => {
  try {
    const { id, role } = req.user;

    // Only users can self-delete through this endpoint
    if (role !== 'user') {
      return res.status(403).json({ success: false, message: 'Only user accounts can be deleted this way' });
    }

    const deleted = await User.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({ success: true, message: 'Account deleted successfully' });
  } catch (err) {
    console.error('Delete account error:', err);
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};