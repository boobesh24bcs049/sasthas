import { Router } from 'express';
import { createCategory, deleteCategory, listAdminCategories, updateCategory } from '../controllers/categoryController.js';
import { createProduct, deleteProduct, getAdminProduct, listAdminProducts, restockProductVariant, updateProduct } from '../controllers/productController.js';
import { createUploadController } from '../controllers/uploadController.js';
import { uploadSingleAsset, validateUploadedAsset } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { restockSchema } from '../validators/admin.js';
import { adminProductListQuerySchema, categorySchema, createProductSchema, idParamSchema, updateProductSchema } from '../validators/catalog.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { USER_ROLES } from '../config/constants.js';

export function adminCatalogRouter(env) {
  const router = Router();
  router.use(requireAuth(env), requireRole(USER_ROLES.ADMIN));
  router.get('/products', validate(adminProductListQuerySchema, 'query'), asyncHandler(listAdminProducts));
  router.get('/products/:id', validate(idParamSchema, 'params'), asyncHandler(getAdminProduct));
  router.post('/products', validate(createProductSchema), asyncHandler(createProduct));
  router.put('/products/:id', validate(idParamSchema, 'params'), validate(updateProductSchema), asyncHandler(updateProduct));
  router.post('/products/:id/restock', validate(idParamSchema, 'params'), validate(restockSchema), asyncHandler(restockProductVariant));
  router.delete('/products/:id', validate(idParamSchema, 'params'), asyncHandler(deleteProduct));
  router.post('/products/upload', uploadSingleAsset, validateUploadedAsset, asyncHandler(createUploadController(env)));
  router.get('/categories', asyncHandler(listAdminCategories));
  router.post('/categories', validate(categorySchema), asyncHandler(createCategory));
  router.put('/categories/:id', validate(idParamSchema, 'params'), validate(categorySchema.partial()), asyncHandler(updateCategory));
  router.delete('/categories/:id', validate(idParamSchema, 'params'), asyncHandler(deleteCategory));
  return router;
}
