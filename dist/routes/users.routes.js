"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const users_controller_1 = require("../controllers/users.controller");
const router = (0, express_1.Router)();
/**
 * @swagger
 * /api/users/me/onboarding:
 *   patch:
 *     summary: Marca el onboarding como completado para el usuario autenticado
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       204:
 *         description: Onboarding marcado como completado
 *       401:
 *         description: Token no proporcionado o inválido
 */
router.patch('/me/onboarding', auth_1.verifyToken, users_controller_1.completeOnboarding);
exports.default = router;
