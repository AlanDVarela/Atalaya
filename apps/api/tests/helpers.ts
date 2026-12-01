import { randomUUID } from 'node:crypto';
import { DOCUMENTOS_LEGALES, LEGAL } from '@licitaia/shared';
import type { Rol } from '@prisma/client';
import request from 'supertest';
import { createApp } from '../src/app';
import { hashPassword } from '../src/auth/password';
import { prisma } from '../src/config/prisma';

export const app = createApp();
export const CSRF = { 'X-Requested-With': 'licitaia' };
export const PASSWORD = 'Clave-De-Prueba-123';

export const unico = (p: string) => `${p}-${randomUUID().slice(0, 8)}`;

export const crearDependencia = (nombre = unico('Dep')) => prisma.dependencia.create({ data: { nombre } });

export async function crearUsuario(rol: Rol, dependenciaId: string, extra: { debeCambiarPassword?: boolean; password?: string; sinAceptarLegal?: boolean } = {}) {
  const email = `${unico(rol.toLowerCase())}@test.local`;
  const u = await prisma.usuario.create({
    data: {
      email, nombre: `Usuario ${rol}`, rol, dependenciaId,
      passwordHash: await hashPassword(extra.password ?? PASSWORD),
      debeCambiarPassword: extra.debeCambiarPassword ?? false,
    },
  });
  if (extra.sinAceptarLegal !== true) {
    await prisma.aceptacionLegal.createMany({ data: DOCUMENTOS_LEGALES.map((d) => ({ usuarioId: u.id, documento: d, version: LEGAL[d].version })) });
  }
  return { ...u, password: extra.password ?? PASSWORD };
}

/** Un "navegador": conserva las cookies entre peticiones. */
export const navegador = () => request.agent(app);
export type Navegador = ReturnType<typeof navegador>;

export async function entrar(email: string, password = PASSWORD): Promise<Navegador> {
  const n = navegador();
  const r = await n.post('/api/auth/login').set(CSRF).send({ email, password });
  if (r.status !== 200) throw new Error(`login falló (${r.status}): ${JSON.stringify(r.body)}`);
  return n;
}

export const cookiesDe = (r: request.Response): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const c of (r.headers['set-cookie'] as unknown as string[] | undefined) ?? []) {
    const [kv] = c.split(';');
    const i = kv!.indexOf('=');
    out[kv!.slice(0, i)] = kv!.slice(i + 1);
  }
  return out;
};
