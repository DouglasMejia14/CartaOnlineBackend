import { Router } from 'express';
import {
  listCatalogs,
  createCatalog,
  getCatalogBySlug,
  getCatalogById,
  updateCatalog,
  deleteCatalog,
  addItem,
  updateItem,
  removeItem,
} from '../controllers/catalogs.controller';
import { verifyToken } from '../middleware/auth';

const router = Router();

// Todas las rutas requieren sesión activa
router.get('/', verifyToken, listCatalogs);
router.post('/', verifyToken, createCatalog);
router.get('/slug/:slug', getCatalogBySlug); // pública — sin token (acceso por QR / URL compartida)
router.get('/:id', verifyToken, getCatalogById);
router.put('/:id', verifyToken, updateCatalog);
router.delete('/:id', verifyToken, deleteCatalog);

// Items
router.post('/:id/items', verifyToken, addItem);
router.put('/:id/items/:itemId', verifyToken, updateItem);
router.delete('/:id/items/:itemId', verifyToken, removeItem);

export default router;
