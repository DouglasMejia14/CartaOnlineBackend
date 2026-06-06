"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.api = void 0;
require("dotenv/config");
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const morgan_1 = __importDefault(require("morgan"));
const swagger_ui_express_1 = __importDefault(require("swagger-ui-express"));
const https_1 = require("firebase-functions/v2/https");
const routes_1 = __importDefault(require("./routes"));
const swagger_1 = require("./config/swagger");
const app = (0, express_1.default)();
const PORT = process.env.PORT ?? 3000;
// Middleware
app.use((0, cors_1.default)({
    origin: [
        'http://localhost:5173',
        'https://cartasonline.web.app',
    ],
}));
app.use((0, morgan_1.default)('dev'));
app.use(express_1.default.json());
app.use(express_1.default.urlencoded({ extended: true }));
// Rutas
app.use('/api', routes_1.default);
// Documentación Swagger
app.use('/docs', swagger_ui_express_1.default.serve, swagger_ui_express_1.default.setup(swagger_1.swaggerSpec));
app.get('/docs.json', (_req, res) => {
    res.json(swagger_1.swaggerSpec);
});
// Health check
app.get('/', (_req, res) => {
    res.json({ status: 'ok', message: 'CartaOnline Backend funcionando' });
});
// Ruta no encontrada
app.use((_req, res) => {
    res.status(404).json({ error: 'Ruta no encontrada' });
});
// Error global
app.use((err, _req, res, _next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Error interno del servidor' });
});
// Desarrollo local: levanta el servidor HTTP
if (!process.env.FIREBASE_CONFIG) {
    app.listen(PORT, () => {
        console.log(`Servidor corriendo en http://localhost:${PORT}`);
    });
}
// Firebase Functions: exporta el app como función HTTPS pública
exports.api = (0, https_1.onRequest)({ invoker: 'public' }, app);
