import type { Prisma, Rol, Usuario } from '@prisma/client';
import { generarPasswordTemporal, hashPassword } from '../auth/password';
import { prisma } from '../config/prisma';
import { HttpError, notFound } from '../lib/errors';
import { BitacoraService } from './BitacoraService';

type ConDependencia = Usuario & { dependencia: { nombre: string } };

/** Vista para el ADMIN. Nunca incluye hash de contraseña ni tokenVersion. */
export const usuarioAdminView = (u: ConDependencia) => ({
  id: u.id,
  nombre: u.nombre,
  email: u.email,
  rol: u.rol,
  activo: u.activo,
  dependenciaId: u.dependenciaId,
  dependenciaNombre: u.dependencia.nombre,
  debeCambiarPassword: u.debeCambiarPassword,
  ultimoAcceso: u.ultimoAcceso,
  creadoEn: u.creadoEn,
});

const INCLUDE = { dependencia: { select: { nombre: true } } } as const;
const NO_AUTO = 'No puedes modificar tu propia cuenta';

async function cargar(id: string) {
  const u = await prisma.usuario.findUnique({ where: { id }, include: INCLUDE });
  if (!u) throw notFound('Usuario');
  return u;
}

/** Siempre debe quedar al menos un ADMIN activo (se cuenta dentro de la misma transacción). */
async function exigirOtroAdmin(tx: Prisma.TransactionClient, excluyendoId: string) {
  const otros = await tx.usuario.count({ where: { rol: 'ADMIN', activo: true, id: { not: excluyendoId } } });
  if (otros < 1) throw new HttpError(409, 'Debe quedar al menos un administrador activo');
}

const evento = (actor: string, u: Usuario, accion: string, datos: Record<string, unknown> = {}) =>
  BitacoraService.registrar({ dependenciaId: u.dependenciaId, usuarioId: actor, accion, entidad: 'Usuario', entidadId: u.id, datos });

/** Subir tokenVersion y revocar refresh hace que el cambio surta efecto de inmediato. */
const invalidarSesiones = (tx: Prisma.TransactionClient, usuarioId: string) =>
  Promise.all([
    tx.usuario.update({ where: { id: usuarioId }, data: { tokenVersion: { increment: 1 } } }),
    tx.sesionRefresh.updateMany({ where: { usuarioId, revocadoEn: null }, data: { revocadoEn: new Date() } }),
  ]);

export const UsuarioAdminService = {
  async listar(dependenciaId?: string) {
    const us = await prisma.usuario.findMany({
      where: dependenciaId ? { dependenciaId } : {},
      include: INCLUDE,
      orderBy: [{ activo: 'desc' }, { nombre: 'asc' }],
    });
    return us.map(usuarioAdminView);
  },

  /** La contraseña temporal se devuelve UNA vez y no se guarda en claro en ningún lado. */
  async crear(actorId: string, d: { email: string; nombre: string; rol: Rol; dependenciaId: string }) {
    const email = d.email.trim().toLowerCase();
    if (!(await prisma.dependencia.findUnique({ where: { id: d.dependenciaId } }))) throw new HttpError(422, 'La dependencia no existe');
    if (await prisma.usuario.findUnique({ where: { email } })) throw new HttpError(409, 'Ya existe un usuario con ese correo');
    const passwordTemporal = generarPasswordTemporal();
    const u = await prisma.usuario.create({
      data: {
        email, nombre: d.nombre, rol: d.rol, dependenciaId: d.dependenciaId, creadoPorId: actorId,
        passwordHash: await hashPassword(passwordTemporal), debeCambiarPassword: true,
      },
      include: INCLUDE,
    });
    await evento(actorId, u, 'USUARIO_CREADO', { rol: u.rol });
    return { usuario: usuarioAdminView(u), passwordTemporal };
  },

  async cambiarRol(actorId: string, id: string, rol: Rol) {
    if (id === actorId) throw new HttpError(409, NO_AUTO);
    const antes = await cargar(id);
    if (antes.rol === rol) return usuarioAdminView(antes);
    await prisma.$transaction(async (tx) => {
      if (antes.rol === 'ADMIN') await exigirOtroAdmin(tx, id);
      await tx.usuario.update({ where: { id }, data: { rol } });
      await invalidarSesiones(tx, id);
    });
    await evento(actorId, antes, 'ROL_CAMBIADO', { rolAnterior: antes.rol, rolNuevo: rol });
    return usuarioAdminView(await cargar(id));
  },

  async desactivar(actorId: string, id: string) {
    if (id === actorId) throw new HttpError(409, NO_AUTO);
    const antes = await cargar(id);
    if (!antes.activo) return usuarioAdminView(antes);
    await prisma.$transaction(async (tx) => {
      if (antes.rol === 'ADMIN') await exigirOtroAdmin(tx, id);
      await tx.usuario.update({ where: { id }, data: { activo: false } });
      await invalidarSesiones(tx, id);
    });
    await evento(actorId, antes, 'USUARIO_DESACTIVADO');
    return usuarioAdminView(await cargar(id));
  },

  async reactivar(actorId: string, id: string) {
    const antes = await cargar(id);
    if (antes.activo) return usuarioAdminView(antes);
    await prisma.usuario.update({ where: { id }, data: { activo: true } });
    await evento(actorId, antes, 'USUARIO_REACTIVADO');
    return usuarioAdminView(await cargar(id));
  },

  async restablecerPassword(actorId: string, id: string) {
    const antes = await cargar(id);
    const passwordTemporal = generarPasswordTemporal();
    const hash = await hashPassword(passwordTemporal);
    await prisma.$transaction(async (tx) => {
      await tx.usuario.update({ where: { id }, data: { passwordHash: hash, debeCambiarPassword: true } });
      await invalidarSesiones(tx, id);
    });
    await evento(actorId, antes, 'PASSWORD_RESTABLECIDA');
    return { usuario: usuarioAdminView(await cargar(id)), passwordTemporal };
  },

  listarDependencias: () => prisma.dependencia.findMany({ orderBy: { nombre: 'asc' } }),

  async crearDependencia(d: { nombre: string; municipio?: string }) {
    if (await prisma.dependencia.findFirst({ where: { nombre: { equals: d.nombre, mode: 'insensitive' } } })) {
      throw new HttpError(409, 'Ya existe una dependencia con ese nombre');
    }
    return prisma.dependencia.create({ data: { nombre: d.nombre, municipio: d.municipio || null } });
  },
};
