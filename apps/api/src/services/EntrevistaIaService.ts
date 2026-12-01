import { checklistCaptura, type DatosProcedimiento, type Importacion } from '@licitaia/shared';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { HttpError, notFound } from '../lib/errors';
import { costoMaximoEstimado, costoUsd, estimarTokens } from '../lib/ia/costo';
import { proveedorIA } from '../lib/ia';
import { SISTEMA_ENTREVISTA, contextoEntrevista, fusionar, parsearTurno } from '../lib/ia/entrevista';
import { armarDocumentos, sinInicioAsistente } from '../lib/ia/prompt';
import { ProcedimientoModel } from '../models/ProcedimientoModel';
import type { AuthUser } from '../types';
import { BitacoraService } from './BitacoraService';
import { GastoIaService } from './GastoIaService';
import type { PropuestaImportada } from './ImportacionIaService';

const HISTORIAL = 8;
/** La conversación de captura se guarda con esta llave (no es un procedimiento real). */
const clave = (procedimientoId: string) => `ENTREVISTA:${procedimientoId}`;
const FIN = 'Ya tengo todo lo necesario. Revisa cada paso del formulario, corrige lo que haga falta y guarda.';

/** Lo que vale hoy: lo propuesto por la IA, pero lo que la persona ya guardó manda. Igual que el formulario. */
function efectivos(datos: Record<string, unknown>): DatosProcedimiento {
  const { _importado, _borrador, ...guardados } = datos as { _importado?: { datos?: object }; _borrador?: unknown };
  void _borrador;
  return { ...(_importado?.datos ?? {}), ...guardados } as DatosProcedimiento;
}

const vistaMensaje = (m: { id: string; rol: string; contenido: string; creadoEn: Date }) => ({ id: m.id, rol: m.rol as 'user' | 'assistant', contenido: m.contenido, creadoEn: m.creadoEn });

export const EntrevistaIaService = {
  async estado(user: AuthUser, procedimientoId: string) {
    const proc = await ProcedimientoModel.findById(procedimientoId, user.dependenciaId);
    if (!proc) throw notFound('Procedimiento');
    const mensajes = await prisma.mensajeIA.findMany({ where: { procedimientoId: clave(proc.id), usuarioId: user.id }, orderBy: { creadoEn: 'asc' }, take: 100 });
    const archivos = await prisma.archivoProcedimiento.findMany({ where: { procedimientoId: proc.id, dependenciaId: user.dependenciaId }, select: { estado: true } });
    return {
      mensajes: mensajes.map(vistaMensaje), checklist: checklistCaptura(efectivos(proc.datos as Record<string, unknown>)),
      documentos: { listos: archivos.filter((a) => a.estado === 'LISTO').length, procesando: archivos.filter((a) => a.estado === 'PROCESANDO').length },
    };
  },

  async conversar(user: AuthUser, procedimientoId: string, mensaje: string) {
    const proc = await ProcedimientoModel.findById(procedimientoId, user.dependenciaId);
    if (!proc) throw notFound('Procedimiento');
    if ((await GastoIaService.mensajesHoy(user.id)) >= env.IA_MAX_MENSAJES_DIA_USUARIO) {
      throw new HttpError(429, `Alcanzaste el límite de ${env.IA_MAX_MENSAJES_DIA_USUARIO} mensajes de IA por día. Intenta mañana.`, undefined, 'IA_LIMITE_DIARIO');
    }
    const datosProc = proc.datos as Record<string, unknown>;
    const antes = efectivos(datosProc);
    const pendientesAntes = checklistCaptura(antes).filter((i) => !i.hecho);
    // Los documentos de apoyo que ya subió (PDF leídos) también son material para llenar el formulario, si caben.
    const listos = await prisma.archivoProcedimiento.findMany({
      where: { procedimientoId: proc.id, dependenciaId: user.dependenciaId, estado: 'LISTO' }, orderBy: { creadoEn: 'asc' }, include: { paginas: { orderBy: { pagina: 'asc' } } },
    });
    const docs = listos.length ? armarDocumentos(listos.map((a) => ({ nombre: a.nombre, paginas: a.paginas }))) : null;
    const textoDocs = docs && docs.tokens <= env.IA_MAX_TOKENS_DOCUMENTO ? `\n\nDocumentos de apoyo que la persona subió (úsalos para extraer datos; no copies lo que no aplique):\n${docs.texto}` : '';
    const contexto = `Solicitud: «${proc.titulo}».\n\n${contextoEntrevista(
      { ...(datosProc._importado as { datos?: object } | undefined)?.datos, ...efectivos(datosProc) }, pendientesAntes)}${textoDocs}`;

    const previos = (await prisma.mensajeIA.findMany({ where: { procedimientoId: clave(proc.id), usuarioId: user.id }, orderBy: { creadoEn: 'desc' }, take: HISTORIAL })).reverse();
    // Las respuestas anteriores se guardan como texto para la persona, pero el modelo imita el formato de lo que ve en el historial:
    // si las ve como prosa, contesta en prosa y no en JSON. Se le muestran con la forma que debe repetir.
    const comoJson = (t: string) => JSON.stringify({ datos: {}, respuesta: t });
    const mensajes = sinInicioAsistente([
      ...previos.map((m) => ({ rol: m.rol as 'user' | 'assistant', contenido: m.rol === 'assistant' ? comoJson(m.contenido) : m.contenido })),
      { rol: 'user' as const, contenido: `${mensaje}\n\n(Responde SOLO con el objeto JSON indicado: {"datos": …, "respuesta": …}.)` },
    ]);
    const modelo = env.IA_MODELO;
    // Si el modelo no devuelve un JSON utilizable se reintenta una vez; el costo de cada llamada se registra.
    let turno: { datos: Importacion; respuesta: string } | null = null;
    let r: Awaited<ReturnType<ReturnType<typeof proveedorIA>['responder']>> | null = null;
    let costo = 0;
    for (let intento = 1; intento <= 2 && !turno; intento++) {
      const reservaId = await GastoIaService.reservar({
        usuarioId: user.id, dependenciaId: user.dependenciaId, procedimientoId: proc.id, modelo, funcion: 'entrevista',
        costoMaxUsd: costoMaximoEstimado(modelo, estimarTokens(SISTEMA_ENTREVISTA) + estimarTokens(contexto) + estimarTokens(mensajes.map((m) => m.contenido).join(' ')), env.IA_MAX_TOKENS_ENTREVISTA),
      });
      try {
        r = await proveedorIA().responder({ modelo, sistemaBase: SISTEMA_ENTREVISTA, documentos: contexto, mensajes, maxTokens: env.IA_MAX_TOKENS_ENTREVISTA });
      } catch (e) {
        await GastoIaService.fallar(reservaId);
        if (e instanceof HttpError) throw e;
        console.error('[ia] fallo de la entrevista de captura:', (e as Error).name);
        throw new HttpError(502, 'No se pudo consultar a la IA en este momento. Intenta de nuevo.', undefined, 'IA_FALLO');
      }
      const c = costoUsd(modelo, r.uso);
      costo += c;
      await GastoIaService.confirmar(reservaId, r.uso, c);
      try {
        if (r.detenidoPor === 'max_tokens') throw new Error('cortada');
        turno = parsearTurno(r.texto);
      } catch (e) {
        // Solo metadatos: ni lo que escribió la persona ni lo que contestó el modelo van al log.
        console.error('[ia] entrevista: respuesta no utilizable', { intento, detenidoPor: r.detenidoPor, largo: r.texto.length, motivo: (e as Error).name === 'SyntaxError' ? 'json_invalido' : (e as Error).message });
      }
    }
    if (!turno || !r) throw new HttpError(422, 'No pude entender bien ese mensaje. ¿Puedes decirlo de otra forma o con un poco más de detalle?', undefined, 'ENTREVISTA_INVALIDA');

    // Se funde sobre lo que ya había propuesto; lo que la persona ya guardó en el formulario no se toca.
    const previa = (datosProc._importado as PropuestaImportada | undefined)?.datos ?? {};
    const propuesta: PropuestaImportada = {
      archivoId: 'entrevista', archivoNombre: 'tu conversación con la IA', extraidoEn: new Date().toISOString(), modelo: r.modelo, datos: fusionar(previa, turno.datos),
    };
    await ProcedimientoModel.updateDatos(proc.id, { ...datosProc, _importado: propuesta } as object);
    const checklist = checklistCaptura(efectivos({ ...datosProc, _importado: propuesta }));
    const completo = checklist.every((i) => i.hecho);
    // Si ya no falta nada, el texto es fijo; si falta algo y el modelo no preguntó, se pregunta por lo primero pendiente.
    const primero = checklist.find((i) => !i.hecho);
    const texto = completo ? FIN : turno.respuesta || `¿Me puedes decir: ${primero!.etiqueta.toLowerCase()}?`;

    await prisma.mensajeIA.create({ data: { procedimientoId: clave(proc.id), usuarioId: user.id, rol: 'user', contenido: mensaje } });
    const respuesta = await prisma.mensajeIA.create({ data: { procedimientoId: clave(proc.id), usuarioId: user.id, rol: 'assistant', contenido: texto } });
    await BitacoraService.registrar({
      dependenciaId: user.dependenciaId, usuarioId: user.id, accion: 'IA_ENTREVISTA', entidad: 'Procedimiento', entidadId: proc.id,
      // Solo metadatos: lo que la persona escribió no va a la bitácora.
      datos: { longitud: mensaje.length, pendientes: checklist.filter((i) => !i.hecho).length, costoUsd: costo },
    });
    return { mensaje: vistaMensaje(respuesta), checklist, completo };
  },

  /** Empieza de cero: borra la conversación y la propuesta de la IA (lo que ya se guardó en el formulario no se toca). */
  async reiniciar(user: AuthUser, procedimientoId: string) {
    const proc = await ProcedimientoModel.findById(procedimientoId, user.dependenciaId);
    if (!proc) throw notFound('Procedimiento');
    await prisma.mensajeIA.deleteMany({ where: { procedimientoId: clave(proc.id), usuarioId: user.id } });
    const { _importado, ...resto } = proc.datos as Record<string, unknown>;
    void _importado;
    await ProcedimientoModel.updateDatos(proc.id, resto as object);
    await BitacoraService.registrar({ dependenciaId: user.dependenciaId, usuarioId: user.id, accion: 'IA_ENTREVISTA_REINICIADA', entidad: 'Procedimiento', entidadId: proc.id });
  },
};
