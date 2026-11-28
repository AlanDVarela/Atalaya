import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { renderizar } from '../lib/ocr/herramientas';
import { prisma } from '../config/prisma';
import { HttpError, notFound } from '../lib/errors';
import { guardar, leer } from '../lib/storage';
import { ProcedimientoModel } from '../models/ProcedimientoModel';
import type { AuthUser } from '../types';
import { BitacoraService } from './BitacoraService';

export const archivoView = (a: {
  id: string; nombre: string; tamano: number; estado: string; totalPaginas: number | null; error: string | null; creadoEn: Date;
}, paginas?: { origen: string }[]) => ({
  id: a.id, nombre: a.nombre, tamano: a.tamano, estado: a.estado, totalPaginas: a.totalPaginas, error: a.error, creadoEn: a.creadoEn,
  ...(paginas ? { paginasOcr: paginas.filter((p) => p.origen === 'OCR').length, paginasNativas: paginas.filter((p) => p.origen === 'NATIVO').length } : {}),
});

async function cargar(id: string, dependenciaId: string) {
  const a = await prisma.archivoProcedimiento.findFirst({ where: { id, dependenciaId } });
  if (!a) throw notFound('Archivo');
  return a;
}

// Caché en memoria de las últimas páginas mostradas (renderizar un PDF grande en cada clic sería lento).
const CACHE_IMAGENES = new Map<string, Buffer>();
const MAX_IMAGENES = 40;

export const ArchivoService = {
  /**
   * Guarda el PDF y lo deja en cola. Si la misma dependencia ya subió exactamente el mismo archivo
   * (mismo SHA-256), reutiliza su texto: el OCR no se repite.
   */
  async subir(user: AuthUser, procedimientoId: string, archivo: { buffer: Buffer; originalname: string }) {
    const p = await ProcedimientoModel.findById(procedimientoId, user.dependenciaId);
    if (!p) throw notFound('Procedimiento');
    if (archivo.buffer.subarray(0, 5).toString('latin1') !== '%PDF-') throw new HttpError(415, 'Solo se aceptan archivos PDF');

    const sha256 = createHash('sha256').update(archivo.buffer).digest('hex');
    const nombre = archivo.originalname.replace(/[\\/]/g, '_').slice(0, 200);
    const previo = await prisma.archivoProcedimiento.findFirst({
      where: { dependenciaId: user.dependenciaId, sha256, estado: 'LISTO' },
      include: { paginas: true },
    });

    let a;
    let reutilizado = false;
    if (previo) {
      reutilizado = true;
      a = await prisma.archivoProcedimiento.create({
        data: {
          procedimientoId, dependenciaId: user.dependenciaId, nombre, tamano: archivo.buffer.length, storageKey: previo.storageKey,
          sha256, estado: 'LISTO', totalPaginas: previo.totalPaginas, subidoPorId: user.id,
          paginas: { create: previo.paginas.map(({ pagina, texto, origen, confianza }) => ({ pagina, texto, origen, confianza })) },
        },
      });
    } else {
      const storageKey = await guardar(archivo.buffer);
      a = await prisma.archivoProcedimiento.create({
        data: {
          procedimientoId, dependenciaId: user.dependenciaId, nombre, tamano: archivo.buffer.length, storageKey, sha256,
          estado: 'PROCESANDO', subidoPorId: user.id, trabajos: { create: {} },
        },
      });
    }
    await BitacoraService.registrar({
      dependenciaId: user.dependenciaId, usuarioId: user.id, accion: 'ARCHIVO_SUBIDO', entidad: 'ArchivoProcedimiento', entidadId: a.id,
      datos: { procedimientoId, nombre, tamano: a.tamano, reutilizado },
    });
    return { archivo: archivoView(a), reutilizado };
  },

  async listar(procedimientoId: string, dependenciaId: string) {
    if (!(await ProcedimientoModel.findById(procedimientoId, dependenciaId))) throw notFound('Procedimiento');
    const as = await prisma.archivoProcedimiento.findMany({
      where: { procedimientoId, dependenciaId }, orderBy: { creadoEn: 'desc' }, include: { paginas: { select: { origen: true } } },
    });
    return as.map((a) => archivoView(a, a.paginas));
  },

  async estado(id: string, dependenciaId: string) {
    const a = await cargar(id, dependenciaId);
    const paginas = await prisma.textoPagina.findMany({ where: { archivoId: id }, select: { origen: true } });
    return archivoView(a, paginas);
  },

  async paginas(id: string, dependenciaId: string) {
    const a = await cargar(id, dependenciaId);
    const ps = await prisma.textoPagina.findMany({ where: { archivoId: id }, orderBy: { pagina: 'asc' } });
    return { archivo: archivoView(a, ps), paginas: ps.map((p) => ({ pagina: p.pagina, origen: p.origen, confianza: p.confianza, texto: p.texto })) };
  },

  /** Vuelve a poner en cola un archivo con error. */
  async reintentar(id: string, user: AuthUser) {
    const a = await cargar(id, user.dependenciaId);
    if (a.estado === 'LISTO') throw new HttpError(409, 'El archivo ya está procesado');
    const enCurso = await prisma.trabajoOcr.count({ where: { archivoId: id, estado: { in: ['PENDIENTE', 'EN_CURSO'] } } });
    if (enCurso === 0) {
      await prisma.$transaction([
        prisma.archivoProcedimiento.update({ where: { id }, data: { estado: 'PROCESANDO', error: null } }),
        prisma.trabajoOcr.create({ data: { archivoId: id } }),
      ]);
    }
    await BitacoraService.registrar({
      dependenciaId: user.dependenciaId, usuarioId: user.id, accion: 'OCR_REINTENTADO', entidad: 'ArchivoProcedimiento', entidadId: id,
    });
    return this.estado(id, user.dependenciaId);
  },

  /** Imagen PNG de una página del PDF original, para verla junto al texto extraído. */
  async imagenPagina(id: string, dependenciaId: string, pagina: number) {
    const a = await cargar(id, dependenciaId);
    if (!Number.isInteger(pagina) || pagina < 1 || (a.totalPaginas != null && pagina > a.totalPaginas)) throw notFound('Página');
    const clave = `${a.id}:${pagina}`;
    const previa = CACHE_IMAGENES.get(clave);
    if (previa) return previa;
    const dir = await mkdtemp(join(tmpdir(), 'atalaya-pag-'));
    try {
      const pdf = join(dir, 'archivo.pdf');
      await writeFile(pdf, await leer(a.storageKey));
      const png = await readFile(await renderizar(pdf, pagina, dir, 110));
      if (CACHE_IMAGENES.size >= MAX_IMAGENES) CACHE_IMAGENES.delete(CACHE_IMAGENES.keys().next().value!);
      CACHE_IMAGENES.set(clave, png);
      return png;
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  },

  async descargar(id: string, dependenciaId: string) {
    const a = await cargar(id, dependenciaId);
    return { nombre: a.nombre, buffer: await leer(a.storageKey) };
  },
};
