import { Router } from 'express';
import * as platosController from '../controllers/platos.controller';

const router = Router();

/**
 * @swagger
 * /api/platos:
 *   get:
 *     summary: Obtener todos los platos
 *     tags: [Platos]
 *     responses:
 *       200:
 *         description: Lista de platos
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Plato'
 */
router.get('/', platosController.getAll);

/**
 * @swagger
 * /api/platos/{id}:
 *   get:
 *     summary: Obtener un plato por ID
 *     tags: [Platos]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Plato encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Plato'
 *       404:
 *         description: Plato no encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/:id', platosController.getById);

/**
 * @swagger
 * /api/platos:
 *   post:
 *     summary: Crear un nuevo plato
 *     tags: [Platos]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nombre, precio]
 *             properties:
 *               nombre:
 *                 type: string
 *               descripcion:
 *                 type: string
 *               precio:
 *                 type: number
 *               categoriaId:
 *                 type: string
 *               imagen:
 *                 type: string
 *               disponible:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: Plato creado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Plato'
 *       400:
 *         description: Datos inválidos
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/', platosController.create);

/**
 * @swagger
 * /api/platos/{id}:
 *   put:
 *     summary: Actualizar un plato
 *     tags: [Platos]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Plato'
 *     responses:
 *       200:
 *         description: Plato actualizado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Plato'
 *       404:
 *         description: Plato no encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.put('/:id', platosController.update);

/**
 * @swagger
 * /api/platos/{id}:
 *   delete:
 *     summary: Eliminar un plato
 *     tags: [Platos]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Plato eliminado
 *       404:
 *         description: Plato no encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.delete('/:id', platosController.remove);

export default router;
