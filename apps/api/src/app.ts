import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { exigirEncabezadoCsrf } from './middlewares/csrf';
import { errorHandler } from './middlewares/errorHandler';
import { routes } from './routes';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN, credentials: true, allowedHeaders: ['Content-Type', 'X-Requested-With'] }));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use('/api', exigirEncabezadoCsrf, routes);
  app.use(errorHandler);
  return app;
}
