import type { Request, Response } from 'express';
import { CambiarPasswordSchema, LoginSchema, PreferenciasSchema, TramiteCrearSchema, permisosDe } from '@licitaia/shared';
import { REFRESH_COOKIE, ponerCookies, quitarCookies } from '../auth/cookies';
import { env } from '../config/env';
import { parse } from '../middlewares/validate';
import { AuthService, type Contexto, type Sesion } from '../services/AuthService';
import { CuentaService } from '../services/CuentaService';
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
  cargo: u.cargo ?? null,
  legalPendiente: u.legalPendiente ?? [],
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
    await AuthService.cerrarSesion(req.cookies?.[REFRESH_COOKIE], req.body?.motivo === 'INACTIVIDAD' ? 'INACTIVIDAD' : undefined);
    quitarCookies(res);
    res.status(204).end();
  },

  me(req: Request, res: Response) {
    const pref = PreferenciasSchema.safeParse(req.user!.preferencias ?? {});
    res.json({
      usuario: usuarioView(req.user!), permisos: permisosDe(req.user!.rol), aiEnabled: env.AI_ENABLED && env.LLM_PROVIDER !== 'mock',
      preferencias: pref.success ? pref.data : PreferenciasSchema.parse({}),
      // Valores fijados por política: la persona los ve pero no los cambia.
      politicas: { inactividadMinutos: env.INACTIVIDAD_MINUTOS, mfaObligatorio: true },
    });
  },

  async guardarPreferencias(req: Request, res: Response) {
    res.json(await CuentaService.guardarPreferencias(req.user!, parse(PreferenciasSchema, req.body)));
  },
  async sesiones(req: Request, res: Response) {
    res.json(await CuentaService.sesiones(req.user!, req.cookies?.[REFRESH_COOKIE]));
  },
  async cerrarSesionRemota(req: Request, res: Response) {
    await CuentaService.cerrarSesion(req.user!, String(req.params.id));
    res.status(204).end();
  },
  async cerrarOtras(req: Request, res: Response) {
    res.json({ cerradas: await CuentaService.cerrarOtras(req.user!, req.cookies?.[REFRESH_COOKIE]) });
  },
  async aceptarLegal(req: Request, res: Response) {
    await CuentaService.aceptarLegal(req.user!, req.ip ?? 'desconocida');
    res.status(204).end();
  },
  async misDatos(req: Request, res: Response) {
    res.json(await CuentaService.misDatos(req.user!));
  },
  async crearTramite(req: Request, res: Response) {
    const t = await CuentaService.crearTramite(req.user!, parse(TramiteCrearSchema, req.body));
    res.status(201).json({ id: t.id, folio: t.folio, tipo: t.tipo, estado: t.estado, creadoEn: t.creadoEn });
  },
  async tramites(req: Request, res: Response) {
    const ts = await CuentaService.tramitesPropios(req.user!);
    res.json(ts.map((t) => ({ id: t.id, folio: t.folio, tipo: t.tipo, estado: t.estado, creadoEn: t.creadoEn })));
  },

  async cambiarPassword(req: Request, res: Response) {
    const { passwordActual, passwordNueva } = parse(CambiarPasswordSchema, req.body);
    respuestaSesion(res, await AuthService.cambiarPassword(req.user!.id, passwordActual, passwordNueva, contexto(req)));
  },
};
