import mongoose from 'mongoose';
import { USER_ROLES } from '../config/constants.js';

const addressSchema = new mongoose.Schema({
  label: { type: String, trim: true, maxlength: 50 },
  fullName: { type: String, trim: true, maxlength: 120 },
  phone: { type: String, trim: true, maxlength: 20, index: true },
  line1: { type: String, trim: true, maxlength: 200 },
  line2: { type: String, trim: true, maxlength: 200 },
  city: { type: String, trim: true, maxlength: 80 },
  state: { type: String, trim: true, maxlength: 80 },
  pincode: { type: String, trim: true, maxlength: 6 },
  isDefault: { type: Boolean, default: false },
}, { _id: true });

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  email: { type: String, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  phone: { type: String, trim: true, maxlength: 20 },
  phoneKey: { type: String, select: false },
  phoneVerifiedAt: Date,
  role: { type: String, enum: Object.values(USER_ROLES), default: USER_ROLES.USER },
  tokenVersion: { type: Number, default: 0, min: 0 },
  addresses: [addressSchema],
  wishlist: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
}, { timestamps: true });

userSchema.index({ email: 1 }, { name: 'email_unique_when_present', unique: true, sparse: true });
userSchema.index({ phoneKey: 1 }, { unique: true, sparse: true });

export const User = mongoose.model('User', userSchema);
