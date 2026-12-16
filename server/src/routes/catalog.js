import { Router } from 'express';
import { listPublicCategories } from '../controllers/categoryController.js';
import { getProduct, listProducts } from '../controllers/productController.js';
import { validate } from '../middleware/validate.js';
import { imageParamSchema, productListQuerySchema, productLookupParamSchema } from '../validators/catalog.js';
import { getCatalogImage } from '../controllers/uploadController.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { previewGuestCart } from '../controllers/cartController.js';
import { cartAvailabilityQuery } from '../validators/store.js';
import { getFeaturedOffer } from '../services/pricingService.js';
import { success } from '../utils/apiResponse.js';

export const catalogRouter = Router();
catalogRouter.get('/images/:id', validate(imageParamSchema, 'params'), asyncHandler(getCatalogImage));
catalogRouter.get('/categories', asyncHandler(listPublicCategories));
catalogRouter.get('/products', validate(productListQuerySchema, 'query'), asyncHandler(listProducts));
catalogRouter.get('/products/:id', validate(productLookupParamSchema, 'params'), asyncHandler(getProduct));
catalogRouter.get('/cart/availability', validate(cartAvailabilityQuery, 'query'), asyncHandler(previewGuestCart));
catalogRouter.get('/offers', asyncHandler(async (req, res) => success(res, { data: await getFeaturedOffer(), message: 'Storefront offer retrieved' })));
