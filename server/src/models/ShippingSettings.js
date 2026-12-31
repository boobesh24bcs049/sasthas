import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  _id: String,
  flatRate: { type: Number, required: true, min: 0 },
  freeShippingThreshold: { type: Number, required: true, min: 0 },
}, { timestamps: true });

export const ShippingSettings = mongoose.model('ShippingSettings', schema);
