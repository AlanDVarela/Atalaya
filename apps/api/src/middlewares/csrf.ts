import type { RequestHandler } from 'express';
import { forbidden } from '../lib/errors';

const METODOS_SEGUROS = new Set(['GET', 'HEAD', 'OPTIONS']);
export const ENCABEZADO_CSRF = 'x-requested-with';
export const VALOR_CSRF = 'licitaia';

/**
 * Defensa contra CSRF además de SameSite=Lax y CORS restringido: toda petición que modifica datos
 * debe traer X-Requested-With. Un formulario o una imagen de otro sitio no puede enviarlo.
 */
export const exigirEncabezadoCsrf: RequestHandler = (req, _res, next) => {
  if (!METODOS_SEGUROS.has(req.method) && req.get(ENCABEZADO_CSRF) !== VALOR_CSRF) {
    throw forbidden('Petición no permitida');
  }
  next();
};
