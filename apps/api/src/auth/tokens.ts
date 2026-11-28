import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { Rol } from '@licitaia/shared';
import { env } from '../config/env';
import { sha256 } from '../lib/hash';

/** Contenido del access token. `tv` debe coincidir con Usuario.tokenVersion o el token se rechaza. */
export interface AccessPayload {
  sub: string;
  rol: Rol;
  dependenciaId: string;
  tv: number;
}

export const firmarAccess = (u: { id: string; rol: Rol; dependenciaId: string; tokenVersion: number }): string =>
  jwt.sign({ rol: u.rol, dependenciaId: u.dependenciaId, tv: u.tokenVersion }, env.JWT_SECRET, {
    subject: u.id,
    algorithm: 'HS256',
    expiresIn: env.ACCESS_TTL_MIN * 60,
  });

/** Lanza si el token es inválido o expiró. */
export function verificarAccess(token: string): AccessPayload {
  const p = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as jwt.JwtPayload;
  if (typeof p.sub !== 'string' || typeof p.rol !== 'string' || typeof p.dependenciaId !== 'string' || typeof p.tv !== 'number') {
    throw new Error('Access token mal formado');
  }
  return { sub: p.sub, rol: p.rol as Rol, dependenciaId: p.dependenciaId, tv: p.tv };
}

/** Refresh token opaco: 256 bits aleatorios. En base solo se guarda el hash. */
export function nuevoRefresh() {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: sha256(token) };
}
export const hashRefresh = (token: string) => sha256(token);
