import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { herramientasOcr, ocrImagen, renderizar, textoNativo, textoUtil, totalPaginas } from '../lib/ocr/herramientas';
import { leer } from '../lib/storage';
import { GastoIaService } from './GastoIaService';

const MAX_INTENTOS = 3;
const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 500);

/** Toma el siguiente trabajo con SKIP LOCKED (también recupera los que se quedaron "en curso" y vencieron). */
async function tomarTrabajo() {
  const filas = await prisma.$queryRaw<{ id: string; archivoId: string; intentos: number }[]>`
    UPDATE "TrabajoOcr" SET estado = 'EN_CURSO', intentos = intentos + 1, "bloqueadoHasta" = now() + interval '15 minutes'
    WHERE id = (
      SELECT id FROM "TrabajoOcr"
      WHERE estado = 'PENDIENTE' OR (estado = 'EN_CURSO' AND "bloqueadoHasta" < now())
      ORDER BY "creadoEn" FOR UPDATE SKIP LOCKED LIMIT 1
    )
    RETURNING id, "archivoId", intentos`;
  return filas[0] ?? null;
}

/** Procesa un archivo: texto nativo por página y, si la página es imagen, OCR con Tesseract (español). */
export async function procesarArchivo(archivoId: string) {
  const a = await prisma.archivoProcedimiento.findUniqueOrThrow({ where: { id: archivoId } });
  const h = await herramientasOcr();
  if (!h.ok) throw new Error(`Faltan herramientas en el servidor: ${h.faltan.join(', ')}`);

  const dir = await mkdtemp(join(tmpdir(), 'licitaia-ocr-'));
  try {
    const pdf = join(dir, 'archivo.pdf');
    await writeFile(pdf, await leer(a.storageKey));
    const total = await totalPaginas(pdf);
    if (total > env.OCR_MAX_PAGINAS) throw new Error(`El PDF tiene ${total} páginas; el máximo permitido es ${env.OCR_MAX_PAGINAS}`);

    let ocr = 0;
    for (let n = 1; n <= total; n++) {
      const nativo = await textoNativo(pdf, n);
      let datos: { texto: string; origen: 'NATIVO' | 'OCR'; confianza: number | null };
      if (textoUtil(nativo)) {
        datos = { texto: nativo.trim(), origen: 'NATIVO', confianza: null };
      } else {
        const r = await ocrImagen(await renderizar(pdf, n, dir));
        datos = { texto: r.texto, origen: 'OCR', confianza: r.confianza };
        ocr++;
      }
      await prisma.textoPagina.upsert({
        where: { archivoId_pagina: { archivoId, pagina: n } },
        create: { archivoId, pagina: n, ...datos },
        update: datos,
      });
    }
    await prisma.archivoProcedimiento.update({ where: { id: archivoId }, data: { estado: 'LISTO', totalPaginas: total, error: null } });
    if (ocr > 0) await GastoIaService.registrarOcr({ usuarioId: a.subidoPorId, dependenciaId: a.dependenciaId, procedimientoId: a.procedimientoId });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Ejecuta un trabajo de la cola. Devuelve false si no había ninguno. */
export async function procesarSiguiente(): Promise<boolean> {
  const t = await tomarTrabajo();
  if (!t) return false;
  try {
    if (t.intentos > MAX_INTENTOS) throw new Error('Se agotaron los intentos de procesamiento');
    await procesarArchivo(t.archivoId);
    await prisma.trabajoOcr.update({ where: { id: t.id }, data: { estado: 'LISTO', error: null } });
  } catch (e) {
    const error = mensaje(e);
    await prisma.$transaction([
      prisma.trabajoOcr.update({ where: { id: t.id }, data: { estado: 'ERROR', error } }),
      prisma.archivoProcedimiento.update({ where: { id: t.archivoId }, data: { estado: 'ERROR', error } }),
    ]);
  }
  return true;
}

let temporizador: NodeJS.Timeout | undefined;
let ocupado = false;

export const WorkerOcr = {
  /** Proceso en segundo plano dentro de la API (en AWS puede correr como una segunda tarea con el mismo código). */
  iniciar() {
    if (temporizador) return;
    temporizador = setInterval(async () => {
      if (ocupado) return;
      ocupado = true;
      try {
        while (await procesarSiguiente());
      } catch (e) {
        console.error('[ocr] error en el worker:', mensaje(e));
      } finally {
        ocupado = false;
      }
    }, env.OCR_POLL_MS);
    temporizador.unref();
    void herramientasOcr().then((h) => console.log(h.ok ? '[ocr] worker activo (Tesseract + poppler)' : `[ocr] AVISO: faltan ${h.faltan.join(', ')}; los PDF escaneados no se podrán leer`));
  },
  detener() {
    if (temporizador) clearInterval(temporizador);
    temporizador = undefined;
  },
};
