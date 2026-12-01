import { randomBytes } from 'node:crypto';
import { DOCUMENTOS_LEGALES, LEGAL, PreferenciasSchema, type Preferencias, type TipoTramite } from '@licitaia/shared';
import { prisma } from '../config/prisma';
import { hashRefresh } from '../auth/tokens';
import { notFound } from '../lib/errors';
import type { AuthUser } from '../types';
import { BitacoraService } from './BitacoraService';

const ev = (u: AuthUser, accion: string, entidad: string, entidadId: string, datos: Record<string, unknown> = {}) =>
  BitacoraService.registrar({ dependenciaId: u.dependenciaId, usuarioId: u.id, accion, entidad, entidadId, datos });

/** Cuántos días hacia atrás se muestran las sesiones ya cerradas (como «dispositivos» anteriores). */
const DIAS_HISTORIAL = 30;

export const CuentaService = {
  /** Documentos legales que la persona aún no acepta en su versión vigente. */
  async legalPendiente(usuarioId: string) {
    const acept = await prisma.aceptacionLegal.findMany({ where: { usuarioId }, select: { documento: true, version: true } });
    return DOCUMENTOS_LEGALES.filter((d) => !acept.some((a) => a.documento === d && a.version === LEGAL[d].version));
  },

  async aceptarLegal(user: AuthUser, ip: string) {
    for (const d of DOCUMENTOS_LEGALES) {
      await prisma.aceptacionLegal.upsert({
        where: { usuarioId_documento_version: { usuarioId: user.id, documento: d, version: LEGAL[d].version } },
        create: { usuarioId: user.id, documento: d, version: LEGAL[d].version, ip }, update: {},
      });
    }
    await ev(user, 'LEGAL_ACEPTADO', 'Usuario', user.id, { terminos: LEGAL.TERMINOS.version, privacidad: LEGAL.PRIVACIDAD.version });
  },

  async guardarPreferencias(user: AuthUser, entrada: unknown): Promise<Preferencias> {
    const p = PreferenciasSchema.parse(entrada);
    await prisma.usuario.update({ where: { id: user.id }, data: { preferencias: p } });
    return p;
  },

  /** Sesiones recientes de la persona. `actual` marca la de este navegador (por su cookie de refresh). */
  async sesiones(user: AuthUser, refreshActual?: string) {
    const hash = refreshActual ? hashRefresh(refreshActual) : null;
    const ahora = new Date();
    const desde = new Date(Date.now() - DIAS_HISTORIAL * 86_400_000);
    const ss = await prisma.sesionRefresh.findMany({ where: { usuarioId: user.id, creadoEn: { gt: desde } }, orderBy: { creadoEn: 'desc' }, take: 50 });
    // Una cadena de renovaciones es UNA sesión para la persona: solo cuenta la vigente (no revocada ni vencida).
    return ss.map((s) => ({
      id: s.id, agente: s.agente ?? '', ip: s.ip ?? '', creadoEn: s.creadoEn,
      activa: !s.revocadoEn && s.expiraEn > ahora, actual: !!hash && s.hash === hash,
    }));
  },

  async cerrarSesion(user: AuthUser, sesionId: string) {
    const s = await prisma.sesionRefresh.findFirst({ where: { id: sesionId, usuarioId: user.id } });
    if (!s) throw notFound('Sesión');
    await prisma.sesionRefresh.updateMany({ where: { id: s.id, revocadoEn: null }, data: { revocadoEn: new Date() } });
    await ev(user, 'SESION_CERRADA_REMOTA', 'Usuario', user.id);
  },

  async cerrarOtras(user: AuthUser, refreshActual?: string) {
    const hash = refreshActual ? hashRefresh(refreshActual) : '';
    const r = await prisma.sesionRefresh.updateMany({ where: { usuarioId: user.id, revocadoEn: null, hash: { not: hash } }, data: { revocadoEn: new Date() } });
    await ev(user, 'SESIONES_CERRADAS_PROPIAS', 'Usuario', user.id, { cantidad: r.count });
    return r.count;
  },

  async crearTramite(user: AuthUser, d: { tipo: TipoTramite; detalle: string }) {
    const folio = `TRM-${new Date().getFullYear()}-${randomBytes(3).toString('hex').toUpperCase()}`;
    const t = await prisma.tramiteUsuario.create({ data: { folio, usuarioId: user.id, tipo: d.tipo, detalle: d.detalle } });
    // En la bitácora solo el tipo y el folio: el detalle puede ser sensible.
    await ev(user, 'TRAMITE_REGISTRADO', 'TramiteUsuario', t.id, { tipo: d.tipo, folio });
    return t;
  },
  tramitesPropios: (user: AuthUser) => prisma.tramiteUsuario.findMany({ where: { usuarioId: user.id }, orderBy: { creadoEn: 'desc' }, take: 50 }),
  async tramitesTodos() {
    const ts = await prisma.tramiteUsuario.findMany({ orderBy: { creadoEn: 'desc' }, take: 200, include: { usuario: { select: { nombre: true, email: true } } } });
    return ts.map((t) => ({ id: t.id, folio: t.folio, tipo: t.tipo, detalle: t.detalle, estado: t.estado, creadoEn: t.creadoEn, nombre: t.usuario.nombre, email: t.usuario.email }));
  },
  async estadoTramite(actor: AuthUser, id: string, estado: string) {
    const t = await prisma.tramiteUsuario.findUnique({ where: { id } });
    if (!t) throw notFound('Trámite');
    await prisma.tramiteUsuario.update({ where: { id }, data: { estado } });
    await ev(actor, 'TRAMITE_ACTUALIZADO', 'TramiteUsuario', id, { folio: t.folio, estado });
  },

  /** Todo lo que la plataforma guarda de la persona (derecho de acceso). */
  async misDatos(user: AuthUser) {
    const u = await prisma.usuario.findUniqueOrThrow({ where: { id: user.id }, include: { dependencia: { select: { nombre: true } } } });
    const [sesiones, eventos, aceptaciones] = await Promise.all([
      prisma.sesionRefresh.findMany({ where: { usuarioId: user.id }, select: { ip: true, agente: true } }),
      prisma.bitacora.count({ where: { usuarioId: user.id } }),
      prisma.aceptacionLegal.findMany({ where: { usuarioId: user.id }, orderBy: { aceptadoEn: 'desc' } }),
    ]);
    return {
      identidad: { nombre: u.nombre, correo: u.email, cargo: u.cargo, rol: u.rol, dependencia: u.dependencia.nombre },
      cuenta: { creadaEn: u.creadoEn, ultimoAcceso: u.ultimoAcceso, tieneFoto: !!u.fotoKey },
      dispositivos: { sesiones: sesiones.length, direccionesIp: [...new Set(sesiones.map((s) => s.ip).filter(Boolean))], navegadores: [...new Set(sesiones.map((s) => s.agente).filter(Boolean))].length },
      bitacora: { eventos },
      preferencias: PreferenciasSchema.parse(u.preferencias ?? {}),
      aceptaciones: aceptaciones.map((a) => ({ documento: a.documento, version: a.version, aceptadoEn: a.aceptadoEn })),
    };
  },

  async cambiarClasificacion(user: AuthUser, procedimientoId: string, clasificacion: 'PUBLICA' | 'RESERVADA' | 'CONFIDENCIAL') {
    const p = await prisma.procedimiento.findFirst({ where: { id: procedimientoId, dependenciaId: user.dependenciaId } });
    if (!p) throw notFound('Procedimiento');
    if (p.clasificacion === clasificacion) return p;
    const nuevo = await prisma.procedimiento.update({ where: { id: p.id }, data: { clasificacion } });
    await ev(user, 'CLASIFICACION_CAMBIADA', 'Procedimiento', p.id, { de: p.clasificacion, a: clasificacion });
    return nuevo;
  },

  /** Registra una consulta de lectura. Para no inflar la bitácora, una misma persona sobre la misma cosa se anota una vez cada 10 min. */
  async registrarConsulta(user: AuthUser, accion: string, entidad: string, entidadId: string, datos: Record<string, unknown> = {}) {
    const reciente = await prisma.bitacora.findFirst({
      where: { usuarioId: user.id, accion, entidadId, creadoEn: { gt: new Date(Date.now() - 10 * 60_000) } }, select: { id: true },
    });
    if (!reciente) await ev(user, accion, entidad, entidadId, datos);
  },
};

