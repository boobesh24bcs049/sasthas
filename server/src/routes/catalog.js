import { Router } from 'express';
import { listPublicCategories } from '../controllers/categoryController.js';
import { getProduct, listProducts } from '../controllers/productController.js';
import { validate } from '../middleware/validate.js';
import { productListQuerySchema, productLookupParamSchema } from '../validators/catalog.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const catalogRouter = Router();
catalogRouter.get('/categories', asyncHandler(listPublicCategories));
catalogRouter.get('/products', validate(productListQuerySchema, 'query'), asyncHandler(listProducts));
catalogRouter.get('/products/:id', validate(productLookupParamSchema, 'params'), asyncHandler(getProduct));
