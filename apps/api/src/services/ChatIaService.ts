import { createHash } from 'node:crypto';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { HttpError, notFound } from '../lib/errors';
import { costoMaximoEstimado, costoUsd, estimarTokens } from '../lib/ia/costo';
import { proveedorIA } from '../lib/ia';
import { CONTEXTO_FORMATO, SISTEMA_BASE, armarDocumentos, extraerCitas, sinInicioAsistente } from '../lib/ia/prompt';
import { ProcedimientoModel } from '../models/ProcedimientoModel';
import type { AuthUser } from '../types';
import { BitacoraService } from './BitacoraService';
import { GastoIaService } from './GastoIaService';

const HISTORIAL = 6;
export const AVISO_FIJO = 'Respuesta orientativa generada con IA. No sustituye la revisión de Derecho ni de la persona competente.';

export interface ChatEntrada {
  procedimientoId: string;
  preguntaId?: string;
  mensaje?: string;
  /** Para consultar un solo documento cuando todos juntos superan el límite. */
  archivoId?: string;
  regenerar?: boolean;
}

const vista = (m: { id: string; rol: string; contenido: string; desdeCache: boolean; creadoEn: Date }) => ({
  id: m.id, rol: m.rol as 'user' | 'assistant', contenido: m.contenido, desdeCache: m.desdeCache, creadoEn: m.creadoEn,
});

export const ChatIaService = {
  preguntas: () => prisma.preguntaSugerida.findMany({ orderBy: { orden: 'asc' } }),

  async historial(user: AuthUser, procedimientoId: string) {
    if (!(await ProcedimientoModel.findById(procedimientoId, user.dependenciaId))) throw notFound('Procedimiento');
    const ms = await prisma.mensajeIA.findMany({ where: { procedimientoId, usuarioId: user.id }, orderBy: { creadoEn: 'asc' }, take: 100 });
    return ms.map(vista);
  },

  /** Borra la conversación de esta persona con el asistente de un procedimiento (solo la suya). */
  async limpiar(user: AuthUser, procedimientoId: string) {
    if (!(await ProcedimientoModel.findById(procedimientoId, user.dependenciaId))) throw notFound('Procedimiento');
    await prisma.mensajeIA.deleteMany({ where: { procedimientoId, usuarioId: user.id } });
  },

  async chat(user: AuthUser, e: ChatEntrada) {
    // 1. Aislamiento: el procedimiento debe ser de la dependencia del usuario.
    const proc = await ProcedimientoModel.findById(e.procedimientoId, user.dependenciaId);
    if (!proc) throw notFound('Procedimiento');

    // 2. Qué se pregunta
    let pregunta: string;
    let preguntaId: string | undefined;
    if (e.preguntaId) {
      const q = await prisma.preguntaSugerida.findUnique({ where: { id: e.preguntaId } });
      if (!q) throw new HttpError(404, 'Pregunta sugerida no encontrada');
      pregunta = q.texto;
      preguntaId = q.id;
    } else {
      pregunta = (e.mensaje ?? '').trim();
      if (!pregunta) throw new HttpError(422, 'Escribe tu pregunta');
      if (pregunta.length > 1000) throw new HttpError(422, 'La pregunta no puede pasar de 1000 caracteres');
    }

    // 3. Documentos listos del procedimiento
    const todos = await prisma.archivoProcedimiento.findMany({
      where: { procedimientoId: proc.id, dependenciaId: user.dependenciaId, ...(e.archivoId ? { id: e.archivoId } : {}) },
      orderBy: { creadoEn: 'asc' },
      include: { paginas: { orderBy: { pagina: 'asc' } } },
    });
    if (e.archivoId && todos.length === 0) throw notFound('Archivo');
    const listos = todos.filter((a) => a.estado === 'LISTO');
    if (listos.length === 0) {
      throw new HttpError(
        422,
        todos.some((a) => a.estado === 'PROCESANDO') ? 'Los documentos aún se están procesando. Intenta en unos momentos.' : 'Sube un PDF a este procedimiento para poder consultarlo.',
        undefined,
        'SIN_DOCUMENTOS',
      );
    }

    // 4. Tamaño: nunca se trunca en silencio
    const docs = armarDocumentos(listos.map((a) => ({ nombre: a.nombre, paginas: a.paginas })));
    if (docs.tokens > env.IA_MAX_TOKENS_DOCUMENTO) {
      throw new HttpError(
        413,
        `Los documentos de este procedimiento son demasiado grandes para consultarlos juntos (≈ ${docs.tokens.toLocaleString('es-MX')} tokens; el límite es ${env.IA_MAX_TOKENS_DOCUMENTO.toLocaleString('es-MX')}). Elige qué documento consultar.`,
        listos.map((a) => ({ id: a.id, nombre: a.nombre, tokens: armarDocumentos([{ nombre: a.nombre, paginas: a.paginas }]).tokens })),
        'DOCUMENTO_GRANDE',
      );
    }

    const contextoHash = createHash('sha256').update(listos.map((a) => a.sha256).sort().join('|')).digest('hex');
    const modelo = env.IA_MODELO;
    const guardarMensajes = async (respuesta: string, desdeCache: boolean) => {
      await prisma.mensajeIA.create({ data: { procedimientoId: proc.id, usuarioId: user.id, rol: 'user', contenido: pregunta, desdeCache } });
      return vista(await prisma.mensajeIA.create({ data: { procedimientoId: proc.id, usuarioId: user.id, rol: 'assistant', contenido: respuesta, desdeCache } }));
    };
    const bitacora = (datos: Record<string, unknown>) =>
      BitacoraService.registrar({
        dependenciaId: user.dependenciaId, usuarioId: user.id, accion: 'IA_CONSULTA', entidad: 'Procedimiento', entidadId: proc.id,
        // Solo metadatos: el texto de la pregunta no va a la bitácora.
        datos: { preguntaId: preguntaId ?? null, longitudPregunta: pregunta.length, ...datos },
      });

    // 5. Caché de respuestas de las preguntas sugeridas: repetirla cuesta 0
    if (preguntaId && !e.regenerar) {
      const c = await prisma.respuestaCache.findUnique({
        where: { dependenciaId_contextoHash_preguntaId_modelo: { dependenciaId: user.dependenciaId, contextoHash, preguntaId, modelo } },
      });
      if (c) {
        const mensaje = await guardarMensajes(c.respuesta, true);
        await GastoIaService.registrarDesdeCache({ usuarioId: user.id, dependenciaId: user.dependenciaId, procedimientoId: proc.id, modelo });
        await bitacora({ desdeCache: true, costoUsd: 0 });
        return { mensaje, desdeCache: true, costoUsd: 0, citas: extraerCitas(c.respuesta), documentos: listos.map((a) => ({ id: a.id, nombre: a.nombre })), aviso: AVISO_FIJO };
      }
    }

    // 6. Límite por usuario
    if ((await GastoIaService.mensajesHoy(user.id)) >= env.IA_MAX_MENSAJES_DIA_USUARIO) {
      throw new HttpError(429, `Alcanzaste el límite de ${env.IA_MAX_MENSAJES_DIA_USUARIO} mensajes de IA por día. Intenta mañana.`, undefined, 'IA_LIMITE_DIARIO');
    }

    // 7. Historial (solo los últimos 6 mensajes) y tope de gasto
    const previos = (
      await prisma.mensajeIA.findMany({ where: { procedimientoId: proc.id, usuarioId: user.id }, orderBy: { creadoEn: 'desc' }, take: HISTORIAL })
    ).reverse();
    const mensajes = sinInicioAsistente([...previos.map((m) => ({ rol: m.rol as 'user' | 'assistant', contenido: m.contenido })), { rol: 'user' as const, contenido: pregunta }]);
    const sistemaBase = `${SISTEMA_BASE}\n\n${CONTEXTO_FORMATO}`;

    const tokensEntrada = estimarTokens(sistemaBase) + docs.tokens + estimarTokens(mensajes.map((m) => m.contenido).join(' '));
    const reservaId = await GastoIaService.reservar({
      usuarioId: user.id, dependenciaId: user.dependenciaId, procedimientoId: proc.id, modelo,
      costoMaxUsd: costoMaximoEstimado(modelo, tokensEntrada, env.IA_MAX_TOKENS_RESPUESTA),
    });

    // 8. Llamada al modelo. Si falla no se cuenta costo.
    let r;
    try {
      r = await proveedorIA().responder({ modelo, sistemaBase, documentos: docs.texto, mensajes, maxTokens: env.IA_MAX_TOKENS_RESPUESTA });
    } catch (err) {
      await GastoIaService.fallar(reservaId);
      if (err instanceof HttpError) throw err;
      console.error('[ia] fallo de la llamada al modelo:', (err as Error).name);
      throw new HttpError(502, 'No se pudo consultar a la IA en este momento. Intenta de nuevo.', undefined, 'IA_FALLO');
    }

    const costo = costoUsd(modelo, r.uso);
    await GastoIaService.confirmar(reservaId, r.uso, costo);

    let texto = r.texto || 'No lo encuentro en los documentos.';
    if (r.detenidoPor === 'max_tokens') texto += '\n\n(La respuesta se cortó por el límite de longitud. Pídeme que la resuma o pregunta por partes.)';
    if (r.detenidoPor === 'rechazo') texto = 'No puedo responder esa pregunta.';

    if (preguntaId && r.detenidoPor === 'fin') {
      const clave = { dependenciaId: user.dependenciaId, contextoHash, preguntaId, modelo };
      await prisma.respuestaCache.upsert({ where: { dependenciaId_contextoHash_preguntaId_modelo: clave }, create: { ...clave, respuesta: texto }, update: { respuesta: texto } });
    }
    const mensaje = await guardarMensajes(texto, false);
    await bitacora({ desdeCache: false, costoUsd: costo, tokens: r.uso, detenidoPor: r.detenidoPor });
    return {
      mensaje, desdeCache: false, costoUsd: costo, uso: r.uso, citas: extraerCitas(texto),
      documentos: listos.map((a) => ({ id: a.id, nombre: a.nombre })), aviso: AVISO_FIJO,
    };
  },
};
