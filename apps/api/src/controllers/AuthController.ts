import type { Request, Response } from 'express';
import { CambiarPasswordSchema, LoginSchema, permisosDe } from '@licitaia/shared';
import { REFRESH_COOKIE, ponerCookies, quitarCookies } from '../auth/cookies';
import { env } from '../config/env';
import { parse } from '../middlewares/validate';
import { AuthService, type Contexto, type Sesion } from '../services/AuthService';
import type { AuthUser } from '../types';

const contexto = (req: Request): Contexto => ({ ip: req.ip ?? 'desconocida', agente: req.get('user-agent') ?? '' });

/** Datos públicos del usuario: nunca hashes, tokens ni la versión de token. */
const usuarioView = (u: AuthUser) => ({
  id: u.id,
  nombre: u.nombre,
  email: u.email,
  rol: u.rol,
  dependenciaId: u.dependenciaId,
  dependenciaNombre: u.dependenciaNombre,
  debeCambiarPassword: u.debeCambiarPassword,
  fotoV: u.fotoKey ? u.fotoKey.slice(0, 8) : null,
});

const respuestaSesion = (res: Response, s: Sesion) => {
  ponerCookies(res, s.access, s.refresh);
  res.json({
    usuario: {
      id: s.usuario.id,
      nombre: s.usuario.nombre,
      email: s.usuario.email,
      rol: s.usuario.rol,
      dependenciaId: s.usuario.dependenciaId,
      debeCambiarPassword: s.usuario.debeCambiarPassword,
    },
  });
};

export const AuthController = {
  async login(req: Request, res: Response) {
    const { email, password } = parse(LoginSchema, req.body);
    respuestaSesion(res, await AuthService.login(email, password, contexto(req)));
  },

  async refresh(req: Request, res: Response) {
    try {
      respuestaSesion(res, await AuthService.refrescar(req.cookies?.[REFRESH_COOKIE], contexto(req)));
    } catch (e) {
      quitarCookies(res);
      throw e;
    }
  },

  async logout(req: Request, res: Response) {
    await AuthService.cerrarSesion(req.cookies?.[REFRESH_COOKIE]);
    quitarCookies(res);
    res.status(204).end();
  },

  me(req: Request, res: Response) {
    res.json({ usuario: usuarioView(req.user!), permisos: permisosDe(req.user!.rol), aiEnabled: env.AI_ENABLED && env.LLM_PROVIDER !== 'mock' });
  },

  async cambiarPassword(req: Request, res: Response) {
    const { passwordActual, passwordNueva } = parse(CambiarPasswordSchema, req.body);
    respuestaSesion(res, await AuthService.cambiarPassword(req.user!.id, passwordActual, passwordNueva, contexto(req)));
  },
};
