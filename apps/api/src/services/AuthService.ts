import type { Usuario } from '@prisma/client';
import { LocalAuthProvider } from '../auth/LocalAuthProvider';
import type { AuthProvider } from '../auth/AuthProvider';
import { hashPassword } from '../auth/password';
import { firmarAccess, hashRefresh, nuevoRefresh } from '../auth/tokens';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { HttpError } from '../lib/errors';
import { sha256 } from '../lib/hash';
import { BitacoraService, DEP_SISTEMA } from './BitacoraService';
import { RateLimitLoginService, claveLogin, clavePassword } from './RateLimitLoginService';

export interface Contexto {
  ip: string;
  agente: string;
}
export interface Sesion {
  access: string;
  refresh: string;
  usuario: Usuario;
}

const provider: AuthProvider = LocalAuthProvider;
const CREDENCIALES_INVALIDAS = 'Correo o contraseña incorrectos';
const SESION_INVALIDA = 'Tu sesión expiró. Inicia sesión de nuevo';
const normalizar = (email: string) => email.trim().toLowerCase();

/** Crea una sesión de refresh y firma el par de tokens. Nunca se registra su contenido. */
async function abrirSesion(u: Usuario, ctx: Contexto): Promise<Sesion & { sesionId: string }> {
  const { token, hash } = nuevoRefresh();
  const s = await prisma.sesionRefresh.create({
    data: {
      usuarioId: u.id,
      hash,
      expiraEn: new Date(Date.now() + env.REFRESH_TTL_DAYS * 86_400_000),
      agente: ctx.agente.slice(0, 300),
      ip: ctx.ip,
    },
  });
  return { access: firmarAccess(u), refresh: token, usuario: u, sesionId: s.id };
}

const revocarTodas = (usuarioId: string) =>
  prisma.sesionRefresh.updateMany({ where: { usuarioId, revocadoEn: null }, data: { revocadoEn: new Date() } });

export const AuthService = {
  async login(emailCrudo: string, password: string, ctx: Contexto): Promise<Sesion> {
    const email = normalizar(emailCrudo);
    const clave = claveLogin(email, ctx.ip);
    await RateLimitLoginService.verificar(clave);

    const r = await provider.autenticar(email, password);
    if (!r.usuario) {
      const bloqueado = await RateLimitLoginService.registrarFallo(clave);
      const conocido = r.conocido;
      await BitacoraService.registrar({
        dependenciaId: conocido?.dependenciaId ?? DEP_SISTEMA,
        usuarioId: conocido?.id,
        accion: 'LOGIN_FALLIDO',
        entidad: 'Usuario',
        entidadId: conocido?.id ?? 'desconocido',
        // Del correo solo se guarda su hash; nunca contraseñas ni tokens.
        datos: { motivo: r.motivo, emailHash: sha256(email), ip: ctx.ip, ...(bloqueado ? { bloqueoActivado: true } : {}) },
      });
      throw new HttpError(401, CREDENCIALES_INVALIDAS, undefined, 'CREDENCIALES_INVALIDAS');
    }

    await RateLimitLoginService.limpiar(clave);
    const u = await prisma.usuario.update({ where: { id: r.usuario.id }, data: { ultimoAcceso: new Date() } });
    const sesion = await abrirSesion(u, ctx);
    await BitacoraService.registrar({
      dependenciaId: u.dependenciaId, usuarioId: u.id, accion: 'LOGIN', entidad: 'Usuario', entidadId: u.id, datos: { ip: ctx.ip },
    });
    return sesion;
  },

  /** Rota el refresh: el token usado queda revocado y se emite uno nuevo. */
  async refrescar(tokenCrudo: string | undefined, ctx: Contexto): Promise<Sesion> {
    if (!tokenCrudo) throw new HttpError(401, SESION_INVALIDA, undefined, 'SESION_EXPIRADA');
    const s = await prisma.sesionRefresh.findUnique({ where: { hash: hashRefresh(tokenCrudo) }, include: { usuario: true } });
    if (!s) throw new HttpError(401, SESION_INVALIDA, undefined, 'SESION_EXPIRADA');

    if (s.revocadoEn) {
      // Token ya usado o cerrado: posible reutilización. (Cierre de todas las sesiones: ver PENDIENTES_SEGURIDAD.)
      await BitacoraService.registrar({
        dependenciaId: s.usuario.dependenciaId, usuarioId: s.usuarioId, accion: 'REFRESH_REVOCADO', entidad: 'Usuario',
        entidadId: s.usuarioId, datos: { ip: ctx.ip },
      });
      throw new HttpError(401, SESION_INVALIDA, undefined, 'SESION_EXPIRADA');
    }
    if (s.expiraEn <= new Date() || !s.usuario.activo) throw new HttpError(401, SESION_INVALIDA, undefined, 'SESION_EXPIRADA');

    // Revocar y emitir de forma atómica: si dos peticiones usan el mismo token, solo una gana.
    const gano = await prisma.sesionRefresh.updateMany({ where: { id: s.id, revocadoEn: null }, data: { revocadoEn: new Date() } });
    if (gano.count !== 1) throw new HttpError(401, SESION_INVALIDA, undefined, 'SESION_EXPIRADA');
    const nueva = await abrirSesion(s.usuario, ctx);
    await prisma.sesionRefresh.update({ where: { id: s.id }, data: { reemplazadoPorId: nueva.sesionId } });
    return nueva;
  },

  async cerrarSesion(tokenCrudo: string | undefined, motivo?: 'INACTIVIDAD') {
    if (!tokenCrudo) return;
    const s = await prisma.sesionRefresh.findUnique({ where: { hash: hashRefresh(tokenCrudo) }, include: { usuario: true } });
    if (!s) return;
    await prisma.sesionRefresh.updateMany({ where: { id: s.id, revocadoEn: null }, data: { revocadoEn: new Date() } });
    await BitacoraService.registrar({
      dependenciaId: s.usuario.dependenciaId, usuarioId: s.usuarioId, accion: motivo === 'INACTIVIDAD' ? 'LOGOUT_INACTIVIDAD' : 'LOGOUT', entidad: 'Usuario', entidadId: s.usuarioId,
    });
  },

  async cambiarPassword(usuarioId: string, actual: string, nueva: string, ctx: Contexto): Promise<Sesion> {
    const clave = clavePassword(usuarioId);
    await RateLimitLoginService.verificar(clave);
    const u = await prisma.usuario.findUniqueOrThrow({ where: { id: usuarioId } });
    if (!(await provider.verificarPassword(u, actual))) {
      await RateLimitLoginService.registrarFallo(clave);
      // 422 y no 401: el front no debe confundirlo con una sesión vencida.
      throw new HttpError(422, 'La contraseña actual no es correcta');
    }
    if (nueva === actual) throw new HttpError(422, 'La contraseña nueva debe ser distinta de la actual');
    await RateLimitLoginService.limpiar(clave);

    // Subir tokenVersion y revocar refresh cierra cualquier otra sesión de este usuario.
    const actualizado = await prisma.usuario.update({
      where: { id: u.id },
      data: { passwordHash: await hashPassword(nueva), debeCambiarPassword: false, tokenVersion: { increment: 1 } },
    });
    await revocarTodas(u.id);
    const sesion = await abrirSesion(actualizado, ctx);
    await BitacoraService.registrar({
      dependenciaId: u.dependenciaId, usuarioId: u.id, accion: 'PASSWORD_CAMBIADA', entidad: 'Usuario', entidadId: u.id,
    });
    return sesion;
  },

  revocarTodas,
};
