import { createHash } from 'node:crypto';
import type { DatosProcedimiento } from '@licitaia/shared';
import { prisma } from '../config/prisma';
import { consultaTsquery, foliosMencionados, fragmentoGeneral, fragmentoHistorial, fragmentoResumen, fragmentosAyuda, fragmentosDeDatos, partir, type Frag } from '../lib/ia/rag';
import { evaluarCapturado } from '../rules/evaluador';

const ACCIONES_HISTORIAL = [
  'PROCEDIMIENTO_CREADO', 'CUESTIONARIO_GUARDADO', 'DOCUMENTO_GENERADO', 'DOCUMENTO_EXPORTADO', 'DOCUMENTO_ENVIAR_A_REVISION_TECNICA', 'DOCUMENTO_APROBAR_TECNICA',
  'DOCUMENTO_APROBAR_JURIDICA', 'DOCUMENTO_AUTORIZAR', 'DOCUMENTO_RECHAZAR', 'ARCHIVO_SUBIDO', 'IA_EXTRACCION',
];

export interface FragmentoHallado {
  id: string;
  fuente: string;
  titulo: string;
  texto: string;
  procedimientoId: string | null;
  archivoId: string | null;
  pagina: number | null;
}

/**
 * Mantiene al día el índice de lo que hay en la plataforma (RAG). Cada procedimiento tiene una huella; si lo
 * capturado, sus documentos o sus archivos cambian, solo se reindexa ese procedimiento.
 */
export const IndiceRagService = {
  async asegurarAyuda() {
    const ayuda = fragmentosAyuda();
    if ((await prisma.fragmentoIA.count({ where: { fuente: 'AYUDA' } })) === ayuda.length && !(await ayudaCambio(ayuda))) return;
    await prisma.$transaction([
      prisma.fragmentoIA.deleteMany({ where: { fuente: 'AYUDA' } }),
      prisma.fragmentoIA.createMany({ data: ayuda.map((f) => ({ dependenciaId: null, procedimientoId: null, archivoId: null, pagina: null, fuente: f.fuente, titulo: f.titulo, texto: f.texto })) }),
    ]);
  },

  /** Reindexa lo que cambió en la dependencia. Devuelve cuántos procedimientos se reindexaron. */
  async sincronizar(dependenciaId: string): Promise<number> {
    await this.asegurarAyuda();
    const procs = await prisma.procedimiento.findMany({
      where: { dependenciaId },
      orderBy: { folio: 'asc' },
      include: { documentos: true, archivos: { include: { paginas: { orderBy: { pagina: 'asc' } } } }, licitantes: { select: { id: true } } },
    });

    const cambiados = procs.filter((p) => huellaDe(p) !== p.indiceHuella);
    if (cambiados.length) {
      const ids = new Set<string>();
      for (const p of cambiados) { ids.add(p.id); p.documentos.forEach((d) => ids.add(d.id)); p.archivos.forEach((a) => ids.add(a.id)); }
      const eventos = await prisma.bitacora.findMany({ where: { dependenciaId, entidadId: { in: [...ids] }, accion: { in: ACCIONES_HISTORIAL } }, orderBy: { id: 'desc' }, take: 600 });
      const nombres = new Map((await prisma.usuario.findMany({ where: { dependenciaId }, select: { id: true, nombre: true } })).map((u) => [u.id, u.nombre]));

      for (const p of cambiados) {
        const ref = `${p.folio} · ${p.titulo}`;
        const datos = p.datos as Record<string, unknown>;
        const { _importado, _borrador, ...guardados } = datos;
        void _borrador; void _importado; // la propuesta de la IA sin revisar no es un dato de la plataforma
        const fs: Frag[] = [
          fragmentoResumen(ref, {
            estado: p.documentos.length ? estadoMasAvanzado(p.documentos.map((d) => d.estado)) : p.estado,
            pasosCompletos: ['generales', 'partidas', 'requisitos', 'fechas', 'portada'].filter((k) => !!guardados[k]),
            documentos: p.documentos.map((d) => ({ tipo: d.tipo, estado: d.estado, versionActual: d.versionActual })),
            alertas: evaluarCapturado(guardados as DatosProcedimiento),
            licitantes: p.licitantes.length,
            archivos: p.archivos.filter((a) => a.estado === 'LISTO').map((a) => a.nombre),
          }),
          ...fragmentosDeDatos(ref, guardados as DatosProcedimiento),
        ];
        for (const a of p.archivos.filter((x) => x.estado === 'LISTO')) {
          for (const pg of a.paginas) {
            if (pg.texto.trim().length < 20) continue;
            partir(pg.texto.trim()).forEach((t) => fs.push({ fuente: 'ARCHIVO', titulo: `${ref} · ${a.nombre} · p. ${pg.pagina}${pg.origen === 'OCR' ? ' (OCR)' : ''}`, texto: t, archivoId: a.id, pagina: pg.pagina }));
          }
        }
        const mios = new Set([p.id, ...p.documentos.map((d) => d.id), ...p.archivos.map((a) => a.id)]);
        const h = fragmentoHistorial(ref, eventos.filter((e) => mios.has(e.entidadId)).slice(0, 40).map((e) => ({ fecha: e.creadoEn, usuario: (e.usuarioId && nombres.get(e.usuarioId)) || 'El sistema', accion: e.accion })));
        if (h) fs.push(h);

        await prisma.$transaction(async (tx) => {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${p.id}))`;
          await tx.fragmentoIA.deleteMany({ where: { procedimientoId: p.id } });
          await tx.fragmentoIA.createMany({ data: fs.map((f) => ({ dependenciaId, procedimientoId: p.id, archivoId: f.archivoId ?? null, pagina: f.pagina ?? null, fuente: f.fuente, titulo: f.titulo, texto: f.texto })) });
          await tx.procedimiento.update({ where: { id: p.id }, data: { indiceHuella: huellaDe(p) } });
        });
      }
    }

    // La ficha general de la dependencia se rehace siempre (es una sola fila pequeña).
    const general = fragmentoGeneral(procs.map((p) => ({ folio: p.folio, titulo: p.titulo, estado: p.documentos.length ? estadoMasAvanzado(p.documentos.map((d) => d.estado)) : p.estado, pasos: ['generales', 'partidas', 'requisitos', 'fechas', 'portada'].filter((k) => !!(p.datos as Record<string, unknown>)[k]).length })));
    await prisma.$transaction([prisma.fragmentoIA.deleteMany({ where: { dependenciaId, fuente: 'GENERAL' } }), prisma.fragmentoIA.createMany({ data: [{ dependenciaId, procedimientoId: null, archivoId: null, pagina: null, fuente: general.fuente, titulo: general.titulo, texto: general.texto }] })]);
    return cambiados.length;
  },

  /**
   * Recupera los fragmentos más relevantes para una pregunta. Solo de la dependencia indicada (más la ayuda general):
   * el aislamiento se aplica aquí, en la consulta, no en la interfaz.
   */
  async buscar(dependenciaId: string, pregunta: string, opciones: { procedimientoId?: string; k?: number } = {}): Promise<FragmentoHallado[]> {
    const k = opciones.k ?? 10;
    const q = consultaTsquery(pregunta);
    const folios = foliosMencionados(pregunta);
    const mencionados = folios.length
      ? await prisma.procedimiento.findMany({ where: { dependenciaId, OR: folios.map((f) => ({ folio: { startsWith: `${f}/` } })) }, select: { id: true } })
      : [];
    const alcance = opciones.procedimientoId ?? null;

    const consulta = (procId: string | null, limite: number) =>
      q
        ? prisma.$queryRaw<FragmentoHallado[]>`
            SELECT id, fuente, titulo, texto, "procedimientoId", "archivoId", pagina
            FROM "FragmentoIA"
            WHERE ("dependenciaId" = ${dependenciaId} OR "dependenciaId" IS NULL)
              AND (${procId}::text IS NULL OR "procedimientoId" = ${procId})
              AND tsv @@ to_tsquery('es_unaccent', ${q})
            ORDER BY ts_rank_cd(tsv, to_tsquery('es_unaccent', ${q})) DESC
            LIMIT ${limite}`
        : Promise.resolve([] as FragmentoHallado[]);

    const hallados = [
      ...(await consulta(alcance, k)),
      // Si la pregunta nombra un procedimiento, se busca también dentro de él para no perder sus fragmentos por el ranking global.
      ...(alcance ? [] : (await Promise.all(mencionados.map((m) => consulta(m.id, 6)))).flat()),
    ];

    // Siempre: la ficha general y la ficha de estado de los procedimientos involucrados.
    const involucrados = [...new Set([...(alcance ? [alcance] : []), ...mencionados.map((m) => m.id), ...hallados.map((h) => h.procedimientoId).filter((x): x is string => !!x)])].slice(0, 4);
    const fijos = await prisma.fragmentoIA.findMany({
      // Las fichas de estado son cortas: se entregan las de TODOS los procedimientos (hasta 12) para que las preguntas globales
      // («¿qué alertas tienen mis procedimientos?») se puedan contestar completas. El historial, solo el de los más involucrados.
      where: { OR: [{ dependenciaId, fuente: 'GENERAL' }, { dependenciaId, fuente: 'RESUMEN' }, ...(involucrados.length ? [{ dependenciaId, fuente: 'HISTORIAL', procedimientoId: { in: involucrados.slice(0, 2) } }] : [])] },
      take: 20,
      orderBy: { titulo: 'asc' },
      select: { id: true, fuente: true, titulo: true, texto: true, procedimientoId: true, archivoId: true, pagina: true },
    });

    const vistos = new Set<string>();
    return [...fijos, ...hallados].filter((f) => !vistos.has(f.id) && vistos.add(f.id));
  },
};

const PRIORIDAD = ['BORRADOR', 'EN_REVISION_TECNICA', 'EN_REVISION_JURIDICA', 'PENDIENTE_AUTORIZACION', 'AUTORIZADO'];
/** Etapa más adelantada entre los documentos de un procedimiento. */
const estadoMasAvanzado = (estados: string[]) => estados.reduce((a, b) => (PRIORIDAD.indexOf(b) > PRIORIDAD.indexOf(a) ? b : a), 'BORRADOR');

function huellaDe(p: { datos: unknown; titulo: string; estado: string; documentos: { tipo: string; estado: string; versionActual: number }[]; archivos: { id: string; estado: string; totalPaginas: number | null }[]; licitantes: unknown[] }) {
  return createHash('sha256').update(JSON.stringify([p.datos, p.titulo, p.estado, p.documentos.map((d) => [d.tipo, d.estado, d.versionActual]), p.archivos.map((a) => [a.id, a.estado, a.totalPaginas]), p.licitantes.length])).digest('hex');
}

async function ayudaCambio(ayuda: Frag[]): Promise<boolean> {
  const act = await prisma.fragmentoIA.findMany({ where: { fuente: 'AYUDA' }, select: { titulo: true, texto: true } });
  const mapa = new Map(act.map((a) => [a.titulo, a.texto]));
  return ayuda.some((f) => mapa.get(f.titulo) !== f.texto);
}
