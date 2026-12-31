import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { Product } from '../models/Product.js';
import { User } from '../models/User.js';
import { success } from '../utils/apiResponse.js';
import { normalizePhone, phoneMatchPattern } from '../utils/phone.js';
import { storefrontProductFilter } from '../services/catalogVisibility.js';
export async function profile(req, res) {
  const { name, phone, currentPassword } = req.body;
  if (phone === '') {
    return res.status(422).json({ success: false, data: null, message: 'Keep a phone number on your account so you can sign in.' });
  }
  const filter = { _id: req.user.id };
  const phoneChanged = phone && phone !== normalizePhone(req.user.phone);
  if (phoneChanged) {
    if (!currentPassword) return res.status(422).json({ success: false, data: null, message: 'Enter your current password to change your phone number.' });
    const account = await User.findById(req.user.id).select('+passwordHash +tokenVersion');
    if (!account || account.tokenVersion !== req.user.tokenVersion || !(await bcrypt.compare(currentPassword, account.passwordHash))) {
      return res.status(403).json({ success: false, data: null, message: 'Current password is incorrect or your session changed.' });
    }
    filter.tokenVersion = account.tokenVersion;
    filter.phone = req.user.phone ?? null;
    const duplicate = await User.exists({
      _id: mongoose.trusted({ $ne: req.user.id }),
      phone: phoneMatchPattern(phone),
    });
    if (duplicate) return res.status(409).json({ success: false, data: null, message: 'This phone number is already linked to another account' });
  }
  const fields = { ...(name !== undefined && { name }), ...(phoneChanged && { phone, phoneKey: phone }) };
  const update = { $set: fields, ...(phoneChanged && { $unset: { phoneVerifiedAt: 1 } }) };
  const user = await User.findOneAndUpdate(filter, update, { returnDocument: 'after', runValidators: true });
  if (!user) return res.status(409).json({ success: false, data: null, message: 'Your account changed. Refresh and try again.' });
  return success(res, { data: { id: user.id, name: user.name, email: user.email, phone: user.phone, addresses: user.addresses }, message: 'Profile updated' });
}
export async function addAddress(req, res) { const user = await User.findById(req.user.id); if (req.body.isDefault) user.addresses.forEach((address) => { address.isDefault = false; }); user.addresses.push(req.body); await user.save(); return success(res, { status: 201, data: user.addresses, message: 'Address added' }); }
export async function updateAddress(req, res) { const user = await User.findById(req.user.id); const address = user.addresses.id(req.params.addressId); if (!address) return res.status(404).json({ success: false, data: null, message: 'Address not found' }); if (req.body.isDefault) user.addresses.forEach((entry) => { entry.isDefault = false; }); Object.assign(address, req.body); await user.save(); return success(res, { data: user.addresses, message: 'Address updated' }); }
export async function removeAddress(req, res) { const user = await User.findById(req.user.id); const address = user.addresses.id(req.params.addressId); if (!address) return res.status(404).json({ success: false, data: null, message: 'Address not found' }); address.deleteOne(); await user.save(); return success(res, { data: user.addresses, message: 'Address removed' }); }
export async function wishlist(req, res) {
  res.set('Cache-Control', 'no-store');
  const user = await User.findById(req.user.id).populate({
    path: 'wishlist',
    select: 'name slug price salePrice images variants totalStock isActive defaultColor',
    match: await storefrontProductFilter(),
  });
  if (!user) return res.status(404).json({ success: false, data: null, message: 'Account not found' });
  return success(res, { data: user.wishlist, message: 'Wishlist retrieved' });
}
export async function addWishlist(req, res) {
  const product = await Product.exists({ _id: req.body.productId, ...await storefrontProductFilter() });
  if (!product) return res.status(404).json({ success: false, data: null, message: 'Product not found' });
  await User.updateOne({ _id: req.user.id }, { $addToSet: { wishlist: product._id } });
  return success(res, { message: 'Saved to wishlist' });
}

export async function removeWishlist(req, res) {
  await User.updateOne({ _id: req.user.id }, { $pull: { wishlist: req.params.id } });
  return success(res, { message: 'Removed from wishlist' });
}
