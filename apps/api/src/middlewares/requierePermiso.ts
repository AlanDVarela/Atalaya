import type { RequestHandler } from 'express';
import { tienePermiso, type Permiso } from '@licitaia/shared';
import { forbidden } from '../lib/errors';

/** Exige que el rol del usuario autenticado tenga el permiso (ver permisos.ts). Siempre en el servidor. */
export const requierePermiso =
  (permiso: Permiso): RequestHandler =>
  (req, _res, next) => {
    if (!req.user || !tienePermiso(req.user.rol, permiso)) throw forbidden();
    next();
  };
