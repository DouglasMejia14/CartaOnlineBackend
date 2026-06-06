import { Router } from 'express';
import { verifyToken } from '../middleware/auth';
import { completeOnboarding } from '../controllers/users.controller';

const router = Router();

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
router.patch('/me/onboarding', verifyToken, completeOnboarding);

export default router;
