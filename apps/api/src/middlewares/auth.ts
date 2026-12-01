import type { Request, RequestHandler } from 'express';
import { ACCESS_COOKIE } from '../auth/cookies';
import { verificarAccess } from '../auth/tokens';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { HttpError } from '../lib/errors';
import { CuentaService } from '../services/CuentaService';

/** Valida el access token contra la base: usuario activo y tokenVersion vigente. */
async function cargarUsuario(req: Request) {
  const token = req.cookies?.[ACCESS_COOKIE];
  if (!token) throw new HttpError(401, 'Inicia sesión para continuar', undefined, 'NO_AUTENTICADO');
  let payload;
  try {
    payload = verificarAccess(token);
  } catch {
    throw new HttpError(401, 'Tu sesión expiró. Inicia sesión de nuevo', undefined, 'ACCESS_EXPIRADO');
  }
  const u = await prisma.usuario.findUnique({ where: { id: payload.sub }, include: { dependencia: { select: { nombre: true } } } });
  // Desactivar al usuario o cambiarle el rol sube tokenVersion: el token vigente deja de servir de inmediato.
  if (!u || !u.activo || u.tokenVersion !== payload.tv) {
    throw new HttpError(401, 'Tu sesión ya no es válida. Inicia sesión de nuevo', undefined, 'SESION_INVALIDA');
  }
  req.user = {
    id: u.id,
    dependenciaId: u.dependenciaId,
    dependenciaNombre: u.dependencia.nombre,
    rol: u.rol,
    nombre: u.nombre,
    email: u.email,
    debeCambiarPassword: u.debeCambiarPassword,
    fotoKey: u.fotoKey,
    cargo: u.cargo,
    preferencias: u.preferencias,
    legalPendiente: await CuentaService.legalPendiente(u.id),
  };
}

/** Sesión válida Y sin cambio de contraseña pendiente. Es el valor por defecto de todas las rutas. */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  await cargarUsuario(req);
  if (req.user!.debeCambiarPassword) {
    throw new HttpError(403, 'Debes cambiar tu contraseña para continuar', undefined, 'DEBE_CAMBIAR_PASSWORD');
  }
  if (env.LEGAL_ACEPTACION_OBLIGATORIA && req.user!.legalPendiente?.length) {
    throw new HttpError(403, 'Debes aceptar los términos de uso y el aviso de privacidad para continuar', undefined, 'LEGAL_PENDIENTE');
  }
  next();
};

/** Solo para /auth/me, /auth/cambiar-password: permite entrar con el cambio pendiente. */
export const requireAuthPermisivo: RequestHandler = async (req, _res, next) => {
  await cargarUsuario(req);
  next();
};
