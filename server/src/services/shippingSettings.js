import { ShippingSettings } from '../models/ShippingSettings.js';

const storeId = 'store';

export async function getShippingSettings(env, session = null) {
  const saved = await ShippingSettings.findById(storeId).select('flatRate freeShippingThreshold -_id').session(session).lean();
  return saved ?? { flatRate: env.SHIPPING_FLAT_RATE, freeShippingThreshold: env.FREE_SHIPPING_THRESHOLD };
}

export async function updateShippingSettings(settings) {
  await ShippingSettings.updateOne({ _id: storeId }, { $set: settings }, { upsert: true, runValidators: true });
  return settings;
}
