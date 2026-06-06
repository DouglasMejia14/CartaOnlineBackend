"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.swaggerSpec = void 0;
const swagger_jsdoc_1 = __importDefault(require("swagger-jsdoc"));
const options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'CartaOnline API',
            version: '1.0.0',
            description: 'API REST para la carta de restaurante online',
        },
        servers: [
            {
                url: 'http://localhost:3000',
                description: 'Servidor local',
            },
            {
                url: 'https://api-gtfml3crja-uc.a.run.app',
                description: 'Firebase Functions (producción)',
            },
        ],
        components: {
            schemas: {
                Plato: {
                    type: 'object',
                    required: ['nombre', 'precio'],
                    properties: {
                        id: { type: 'string', example: 'abc123' },
                        nombre: { type: 'string', example: 'Paella valenciana' },
                        descripcion: { type: 'string', example: 'Arroz con mariscos' },
                        precio: { type: 'number', example: 12.5 },
                        categoriaId: { type: 'string', nullable: true, example: 'cat001' },
                        imagen: { type: 'string', example: 'https://...' },
                        disponible: { type: 'boolean', example: true },
                        creadoEn: { type: 'string', format: 'date-time' },
                        actualizadoEn: { type: 'string', format: 'date-time' },
                    },
                },
                Categoria: {
                    type: 'object',
                    required: ['nombre'],
                    properties: {
                        id: { type: 'string', example: 'cat001' },
                        nombre: { type: 'string', example: 'Entrantes' },
                        descripcion: { type: 'string', example: 'Platos para empezar' },
                        orden: { type: 'integer', example: 1 },
                        creadoEn: { type: 'string', format: 'date-time' },
                        actualizadoEn: { type: 'string', format: 'date-time' },
                    },
                },
                Error: {
                    type: 'object',
                    properties: {
                        error: { type: 'string' },
                    },
                },
            },
        },
        tags: [
            { name: 'Auth', description: 'Registro e inicio de sesión' },
            { name: 'Platos', description: 'Gestión de platos del menú' },
            { name: 'Categorías', description: 'Gestión de categorías del menú' },
        ],
    },
    apis: ['./src/routes/*.ts'],
};
exports.swaggerSpec = (0, swagger_jsdoc_1.default)(options);
