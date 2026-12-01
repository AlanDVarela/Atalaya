import type { ErrorRequestHandler } from 'express';
import { HttpError } from '../lib/errors';

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, detalle: err.detalle, codigo: err.codigo });
    return;
  }
  if ((err as { code?: string }).code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({ error: 'El archivo supera el límite de 10 MB' });
    return;
  }
  // Los errores de la base de datos pueden traer los valores de la consulta: en el log solo va el tipo y el código (y la traza, fuera de producción).
  const e = err as { name?: string; code?: string; stack?: string };
  console.error('[api] error no controlado:', e.name ?? 'Error', e.code ?? '', process.env.NODE_ENV === 'production' ? '' : e.stack?.split('\n').slice(0, 4).join(' | ') ?? '');
  res.status(500).json({ error: 'Ocurrió un error inesperado' });
};
