"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const catalogs_controller_1 = require("../controllers/catalogs.controller");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
// Todas las rutas requieren sesión activa
router.get('/', auth_1.verifyToken, catalogs_controller_1.listCatalogs);
router.post('/', auth_1.verifyToken, catalogs_controller_1.createCatalog);
router.get('/slug/:slug', catalogs_controller_1.getCatalogBySlug); // pública — sin token (acceso por QR / URL compartida)
router.post('/slug/:slug/visit', catalogs_controller_1.incrementCatalogVisitBySlug); // pública — sin token (contador de visitas)
router.get('/:id', auth_1.verifyToken, catalogs_controller_1.getCatalogById);
router.put('/:id', auth_1.verifyToken, catalogs_controller_1.updateCatalog);
router.delete('/:id', auth_1.verifyToken, catalogs_controller_1.deleteCatalog);
// Items
router.post('/:id/items', auth_1.verifyToken, catalogs_controller_1.addItem);
router.put('/:id/items/:itemId', auth_1.verifyToken, catalogs_controller_1.updateItem);
router.delete('/:id/items/:itemId', auth_1.verifyToken, catalogs_controller_1.removeItem);
exports.default = router;
