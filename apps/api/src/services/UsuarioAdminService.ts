import type { Prisma, Rol, Usuario } from '@prisma/client';
import { generarPasswordTemporal, hashPassword } from '../auth/password';
import { prisma } from '../config/prisma';
import { HttpError, notFound } from '../lib/errors';
import { guardar, leer } from '../lib/storage';
import type { AuthUser } from '../types';
import { BitacoraService } from './BitacoraService';

const FOTO_MAX = 2 * 1024 * 1024;
/** Se reconoce la imagen por sus primeros bytes, no por el tipo que declara el navegador. */
function tipoImagen(b: Buffer): string | null {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 12 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.length > 12 && b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}

type ConDependencia = Usuario & { dependencia: { nombre: string } };

/** Vista para el ADMIN. Nunca incluye hash de contraseña ni tokenVersion. */
export const usuarioAdminView = (u: ConDependencia) => ({
  id: u.id,
  nombre: u.nombre,
  email: u.email,
  rol: u.rol,
  cargo: u.cargo,
  activo: u.activo,
  dependenciaId: u.dependenciaId,
  dependenciaNombre: u.dependencia.nombre,
  debeCambiarPassword: u.debeCambiarPassword,
  ultimoAcceso: u.ultimoAcceso,
  creadoEn: u.creadoEn,
  /** Versión de la foto (para que el navegador la recargue al cambiarla); null si no tiene. */
  fotoV: u.fotoKey ? u.fotoKey.slice(0, 8) : null,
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

  async subirFoto(actorId: string, id: string, buf: Buffer | undefined) {
    const antes = await cargar(id);
    if (!buf || buf.length === 0) throw new HttpError(422, 'Elige una imagen');
    if (buf.length > FOTO_MAX) throw new HttpError(413, 'La foto no puede pesar más de 2 MB');
    const mime = tipoImagen(buf);
    if (!mime) throw new HttpError(422, 'La foto debe ser JPG, PNG o WebP');
    const fotoKey = await guardar(buf);
    await prisma.usuario.update({ where: { id }, data: { fotoKey, fotoMime: mime } });
    await evento(actorId, antes, 'FOTO_ACTUALIZADA');
    return usuarioAdminView(await cargar(id));
  },

  async quitarFoto(actorId: string, id: string) {
    const antes = await cargar(id);
    await prisma.usuario.update({ where: { id }, data: { fotoKey: null, fotoMime: null } });
    await evento(actorId, antes, 'FOTO_ELIMINADA');
    return usuarioAdminView(await cargar(id));
  },

  /** La ve la propia persona, el ADMIN y quienes son de su misma dependencia. */
  async foto(viewer: AuthUser, id: string) {
    const u = await prisma.usuario.findUnique({ where: { id } });
    if (!u || !u.fotoKey || !u.fotoMime) throw notFound('Foto');
    if (viewer.rol !== 'ADMIN' && viewer.id !== u.id && viewer.dependenciaId !== u.dependenciaId) throw notFound('Foto');
    return { buffer: await leer(u.fotoKey), mime: u.fotoMime, version: u.fotoKey };
  },

  /** Cambia nombre y dependencia. Al mover de dependencia se cierran sus sesiones (cambia a qué datos accede). */
  async editar(actorId: string, id: string, d: { nombre: string; cargo?: string; dependenciaId: string }) {
    const antes = await cargar(id);
    if (!(await prisma.dependencia.findUnique({ where: { id: d.dependenciaId } }))) throw new HttpError(422, 'La dependencia no existe');
    const cambioDep = antes.dependenciaId !== d.dependenciaId;
    const cargo = d.cargo === undefined ? antes.cargo : d.cargo || null;
    if (!cambioDep && antes.nombre === d.nombre && cargo === antes.cargo) return usuarioAdminView(antes);
    await prisma.$transaction(async (tx) => {
      await tx.usuario.update({ where: { id }, data: { nombre: d.nombre, cargo, dependenciaId: d.dependenciaId } });
      if (cambioDep) await invalidarSesiones(tx, id);
    });
    await evento(actorId, antes, 'USUARIO_EDITADO', { nombreAnterior: antes.nombre, nombreNuevo: d.nombre, ...(cambioDep ? { dependenciaAnterior: antes.dependenciaId, dependenciaNueva: d.dependenciaId } : {}) });
    return usuarioAdminView(await cargar(id));
  },

  /** Cierra todas las sesiones abiertas de la persona sin tocar su contraseña ni su cuenta. */
  async cerrarSesiones(actorId: string, id: string) {
    const antes = await cargar(id);
    await prisma.$transaction((tx) => invalidarSesiones(tx, id));
    await evento(actorId, antes, 'SESIONES_CERRADAS');
    return usuarioAdminView(await cargar(id));
  },

  /** Cifras para el resumen del panel de administración. */
  async resumen() {
    const [usuarios, dependencias, sesionesActivas, fallos24h] = await Promise.all([
      prisma.usuario.findMany({ select: { rol: true, activo: true, debeCambiarPassword: true, ultimoAcceso: true } }),
      prisma.dependencia.count(),
      prisma.sesionRefresh.count({ where: { revocadoEn: null, expiraEn: { gt: new Date() } } }),
      prisma.bitacora.count({ where: { accion: 'LOGIN_FALLIDO', creadoEn: { gt: new Date(Date.now() - 86_400_000) } } }),
    ]);
    const porRol: Record<string, number> = {};
    for (const u of usuarios.filter((x) => x.activo)) porRol[u.rol] = (porRol[u.rol] ?? 0) + 1;
    const hace30 = Date.now() - 30 * 86_400_000;
    return {
      usuarios: usuarios.length,
      activos: usuarios.filter((u) => u.activo).length,
      desactivados: usuarios.filter((u) => !u.activo).length,
      cambioPendiente: usuarios.filter((u) => u.activo && u.debeCambiarPassword).length,
      sinAcceso30d: usuarios.filter((u) => u.activo && (!u.ultimoAcceso || u.ultimoAcceso.getTime() < hace30)).length,
      dependencias, sesionesActivas, fallosLogin24h: fallos24h, porRol,
    };
  },

  async listarDependencias() {
    const deps = await prisma.dependencia.findMany({
      orderBy: { nombre: 'asc' },
      include: { usuarios: { select: { activo: true } }, _count: { select: { procedimientos: true } } },
    });
    return deps.map((d) => ({
      id: d.id, nombre: d.nombre, municipio: d.municipio,
      usuarios: d.usuarios.length, usuariosActivos: d.usuarios.filter((u) => u.activo).length, procedimientos: d._count.procedimientos,
    }));
  },

  async editarDependencia(id: string, d: { nombre: string; municipio?: string }) {
    const dep = await prisma.dependencia.findUnique({ where: { id } });
    if (!dep) throw notFound('Dependencia');
    const repetida = await prisma.dependencia.findFirst({ where: { id: { not: id }, nombre: { equals: d.nombre, mode: 'insensitive' } } });
    if (repetida) throw new HttpError(409, 'Ya existe una dependencia con ese nombre');
    return prisma.dependencia.update({ where: { id }, data: { nombre: d.nombre, municipio: d.municipio || null } });
  },

  async crearDependencia(d: { nombre: string; municipio?: string }) {
    if (await prisma.dependencia.findFirst({ where: { nombre: { equals: d.nombre, mode: 'insensitive' } } })) {
      throw new HttpError(409, 'Ya existe una dependencia con ese nombre');
    }
    return prisma.dependencia.create({ data: { nombre: d.nombre, municipio: d.municipio || null } });
  },
};
