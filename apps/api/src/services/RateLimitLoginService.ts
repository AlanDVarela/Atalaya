import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { HttpError } from '../lib/errors';
import { sha256 } from '../lib/hash';

const claveDe = (...partes: string[]) => sha256(partes.join('|'));
export const claveLogin = (email: string, ip: string) => claveDe('login', email, ip);
export const clavePassword = (usuarioId: string) => claveDe('pwd', usuarioId);

export const RateLimitLoginService = {
  /** Lanza 429 si la clave está bloqueada. Se aplica exista o no el correo: no revela cuentas. */
  async verificar(clave: string) {
    const r = await prisma.intentoLogin.findUnique({ where: { clave } });
    if (r?.bloqueadoHasta && r.bloqueadoHasta > new Date()) {
      throw new HttpError(429, 'Demasiados intentos. Intenta de nuevo en unos minutos.', undefined, 'LOGIN_BLOQUEADO');
    }
  },

  /** Cuenta un fallo; devuelve true si con este fallo se activó el bloqueo. */
  registrarFallo: (clave: string) =>
    prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${clave}))`;
      const ahora = new Date();
      const r = await tx.intentoLogin.findUnique({ where: { clave } });
      const ventanaVigente = r && ahora.getTime() - r.ventanaInicio.getTime() < env.LOGIN_VENTANA_MIN * 60_000;
      const fallos = ventanaVigente ? r.fallos + 1 : 1;
      const bloquea = fallos >= env.LOGIN_MAX_FALLOS;
      const datos = {
        fallos,
        ventanaInicio: ventanaVigente ? r.ventanaInicio : ahora,
        bloqueadoHasta: bloquea ? new Date(ahora.getTime() + env.LOGIN_BLOQUEO_MIN * 60_000) : null,
      };
      await tx.intentoLogin.upsert({ where: { clave }, create: { clave, ...datos }, update: datos });
      return bloquea;
    }),

  limpiar: (clave: string) => prisma.intentoLogin.deleteMany({ where: { clave } }),
};
