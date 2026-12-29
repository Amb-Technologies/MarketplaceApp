import mongoose from 'mongoose';

const shopSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, lowercase: true, trim: true },
  deliveryOptions: {
    courier: { enabled: { type: Boolean, default: true }, fee: { type: Number, default: 0, min: 0 } },
    dispatchRider: { enabled: { type: Boolean, default: true }, fee: { type: Number, default: 0, min: 0 } },
    pickup: { enabled: { type: Boolean, default: true }, fee: { type: Number, default: 0, min: 0 } },
    doorstep: { enabled: { type: Boolean, default: true }, fee: { type: Number, default: 0, min: 0 } },
  },
}, { _id: false });

const sellerSchema = new mongoose.Schema({
  fullName: { type: String, required: true, trim: true },
  shopName: { type: String, required: true, trim: true },
  shops: { type: [String], default: [] },
  shopProfiles: { type: [shopSchema], default: [] },
  isBanned: { type: Boolean, default: false },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: { type: String, required: true, trim: true },
  address: { type: String, default: '', trim: true },
  password: { type: String, required: true },
  avatar: { type: String, default: '' },
  isVerified: { type: Boolean, default: false },
  followers: { type: [String], default: [] },
  customFollowers: { type: Number, default: 0 },
}, { timestamps: true });

export default mongoose.model('Seller', sellerSchema);
