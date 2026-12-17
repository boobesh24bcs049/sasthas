import mongoose from 'mongoose';
import { User } from '../models/User.js';

export async function prepareUserIndexes() {
  await User.init();
  // Build and retain the replacement unique email index before removing the old one.
  const indexes = await User.collection.indexes();
  if (!indexes.some((index) => index.name === 'email_unique_when_present' && index.unique && index.sparse)) {
    throw new Error('The optional email index is unavailable');
  }
  const legacy = indexes.find((index) => index.name === 'email_1' && index.unique
    && index.key.email === 1 && Object.keys(index.key).length === 1
    && !index.sparse && !index.partialFilterExpression);
  if (legacy) {
    try { await User.collection.dropIndex(legacy.name); }
    catch (error) { if (error.code !== 27) throw error; } // Another instance removed the same index.
  }
}

export async function connectDatabase(uri) {
  mongoose.set('sanitizeFilter', true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  try {
    await prepareUserIndexes();
  } catch (error) {
    await mongoose.disconnect();
    throw error;
  }
  return mongoose.connection;
}

export function databaseHealth() {
  return mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
}
