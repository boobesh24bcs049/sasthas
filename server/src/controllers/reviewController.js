import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { Review } from '../models/Review.js';
import { success } from '../utils/apiResponse.js';

export async function createReview(req, res) {
  const product = await Product.findOne({ _id: req.params.id, isActive: true });
  if (!product) return res.status(404).json({ success: false, data: null, message: 'Product not found' });
  const purchase = await Order.exists({ user: req.user.id, status: 'delivered', 'items.product': product._id });
  if (!purchase) return res.status(403).json({ success: false, data: null, message: 'Only verified buyers can review this product' });
  const review = await Review.findOneAndUpdate({ user: req.user.id, product: product._id }, { $set: { rating: req.body.rating, comment: req.body.comment } }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, runValidators: true });
  const [summary] = await Review.aggregate([{ $match: { product: product._id } }, { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } }]);
  await Product.updateOne({ _id: product._id }, { $set: { ratingAvg: summary?.avg || 0, ratingCount: summary?.count || 0 } });
  return success(res, { status: 201, data: review, message: 'Review saved' });
}
