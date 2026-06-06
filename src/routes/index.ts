import { Router } from 'express';
import platosRoutes from './platos.routes';
import categoriasRoutes from './categorias.routes';
import authRoutes from './auth.routes';
import catalogsRoutes from './catalogs.routes';
import usersRoutes from './users.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/platos', platosRoutes);
router.use('/categorias', categoriasRoutes);
router.use('/catalogs', catalogsRoutes);
router.use('/users', usersRoutes);

export default router;
