import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import { onRequest } from 'firebase-functions/v2/https';
import routes from './routes';
import { swaggerSpec } from './config/swagger';

const app = express();
const PORT = process.env.PORT ?? 3000;

// Middleware
app.use(cors({
  origin: [
    'http://localhost:5173',
    'https://cartasonline.web.app',
  ],
}));
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rutas
app.use('/api', routes);

// Documentación Swagger
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get('/docs.json', (_req, res) => {
  res.json(swaggerSpec);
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
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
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
export const api = onRequest({ invoker: 'public' }, app);
