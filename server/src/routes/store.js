import { Router } from 'express';
import { z } from 'zod';
import { addCartItem, getCart, mergeCart, previewCoupon, removeCartItem, updateCartItem } from '../controllers/cartController.js';
import { createReview } from '../controllers/reviewController.js';
import { addAddress, addWishlist, profile, removeAddress, removeWishlist, updateAddress, wishlist } from '../controllers/userController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { addCartSchema, addressSchema, cartItemParams, couponPreviewSchema, mergeCartSchema, productIdParams, profileSchema, reviewSchema, updateCartSchema } from '../validators/store.js';

const addressParams = z.object({ addressId: productIdParams.shape.id });
export function storeRouter(env) {
  const router = Router();
  router.use(requireAuth(env));
  router.get('/cart', asyncHandler(getCart));
  router.post('/cart', validate(addCartSchema), asyncHandler(addCartItem));
  router.put('/cart/:itemId', validate(cartItemParams, 'params'), validate(updateCartSchema), asyncHandler(updateCartItem));
  router.delete('/cart/:itemId', validate(cartItemParams, 'params'), asyncHandler(removeCartItem));
  router.post('/cart/merge', validate(mergeCartSchema), asyncHandler(mergeCart));
  router.post('/cart/coupon', validate(couponPreviewSchema), asyncHandler(previewCoupon));
  router.get('/wishlist', asyncHandler(wishlist));
  router.post('/wishlist', validate(addCartSchema.pick({ productId: true })), asyncHandler(addWishlist));
  router.delete('/wishlist/:id', validate(productIdParams, 'params'), asyncHandler(removeWishlist));
  router.put('/users/profile', validate(profileSchema), asyncHandler(profile));
  router.post('/users/addresses', validate(addressSchema), asyncHandler(addAddress));
  router.put('/users/addresses/:addressId', validate(addressParams, 'params'), validate(addressSchema.partial()), asyncHandler(updateAddress));
  router.delete('/users/addresses/:addressId', validate(addressParams, 'params'), asyncHandler(removeAddress));
  router.post('/products/:id/reviews', validate(productIdParams, 'params'), validate(reviewSchema), asyncHandler(createReview));
  return router;
}
