import type { Importacion } from '@licitaia/shared';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { HttpError, notFound } from '../lib/errors';
import { costoMaximoEstimado, costoUsd, estimarTokens } from '../lib/ia/costo';
import { SISTEMA_EXTRACCION, parsearPropuesta } from '../lib/ia/extraccion';
import { proveedorIA } from '../lib/ia';
import { armarDocumentos } from '../lib/ia/prompt';
import { ProcedimientoModel } from '../models/ProcedimientoModel';
import type { AuthUser } from '../types';
import { BitacoraService } from './BitacoraService';
import { GastoIaService } from './GastoIaService';

export interface PropuestaImportada {
  archivoId: string;
  archivoNombre: string;
  extraidoEn: string;
  modelo: string;
  datos: Importacion;
}

/**
 * IA: lee un PDF ya procesado y PROPONE los datos de la captura. Nada se guarda como dato definitivo:
 * la propuesta queda aparte (`datos._importado`) y la persona la revisa paso por paso antes de guardar.
 */
export const ImportacionIaService = {
  async extraer(user: AuthUser, procedimientoId: string, archivoId: string): Promise<PropuestaImportada> {
    const proc = await ProcedimientoModel.findById(procedimientoId, user.dependenciaId);
    if (!proc) throw notFound('Procedimiento');
    const a = await prisma.archivoProcedimiento.findFirst({
      where: { id: archivoId, procedimientoId: proc.id, dependenciaId: user.dependenciaId },
      include: { paginas: { orderBy: { pagina: 'asc' } } },
    });
    if (!a) throw notFound('Archivo');
    if (a.estado !== 'LISTO') throw new HttpError(422, 'El archivo aún no termina de procesarse', undefined, 'SIN_DOCUMENTOS');

    const docs = armarDocumentos([{ nombre: a.nombre, paginas: a.paginas }]);
    if (docs.tokens > env.IA_MAX_TOKENS_DOCUMENTO) {
      throw new HttpError(413, `El documento es demasiado grande para importarlo (≈ ${docs.tokens.toLocaleString('es-MX')} tokens; el límite es ${env.IA_MAX_TOKENS_DOCUMENTO.toLocaleString('es-MX')}).`, undefined, 'DOCUMENTO_GRANDE');
    }
    const modelo = env.IA_MODELO;
    const mensaje = 'Extrae los datos de estas bases y devuélvelos como el JSON indicado.';
    const reservaId = await GastoIaService.reservar({
      usuarioId: user.id, dependenciaId: user.dependenciaId, procedimientoId: proc.id, modelo, funcion: 'extraccion',
      costoMaxUsd: costoMaximoEstimado(modelo, estimarTokens(SISTEMA_EXTRACCION) + docs.tokens + estimarTokens(mensaje), env.IA_MAX_TOKENS_EXTRACCION),
    });

    let r;
    try {
      r = await proveedorIA().responder({ modelo, sistemaBase: SISTEMA_EXTRACCION, documentos: docs.texto, mensajes: [{ rol: 'user', contenido: mensaje }], maxTokens: env.IA_MAX_TOKENS_EXTRACCION });
    } catch (e) {
      await GastoIaService.fallar(reservaId);
      if (e instanceof HttpError) throw e;
      console.error('[ia] fallo de la extracción:', (e as Error).name);
      throw new HttpError(502, 'No se pudo consultar a la IA en este momento. Intenta de nuevo.', undefined, 'IA_FALLO');
    }
    await GastoIaService.confirmar(reservaId, r.uso, costoUsd(modelo, r.uso));

    let datos: Importacion;
    try {
      if (r.detenidoPor === 'max_tokens') throw new Error('la respuesta se cortó');
      datos = parsearPropuesta(r.texto);
    } catch {
      throw new HttpError(422, 'La IA no pudo leer los datos de este documento de forma confiable. Captúralos a mano o prueba con otro archivo.', undefined, 'EXTRACCION_INVALIDA');
    }

    const propuesta: PropuestaImportada = { archivoId: a.id, archivoNombre: a.nombre, extraidoEn: new Date().toISOString(), modelo: r.modelo, datos };
    await ProcedimientoModel.updateDatos(proc.id, { ...(proc.datos as object), _importado: propuesta } as object);
    await BitacoraService.registrar({
      dependenciaId: user.dependenciaId, usuarioId: user.id, accion: 'IA_EXTRACCION', entidad: 'Procedimiento', entidadId: proc.id,
      datos: { archivoId: a.id, costoUsd: costoUsd(modelo, r.uso) },
    });
    return propuesta;
  },

  async descartar(user: AuthUser, procedimientoId: string) {
    const proc = await ProcedimientoModel.findById(procedimientoId, user.dependenciaId);
    if (!proc) throw notFound('Procedimiento');
    const { _importado, ...resto } = proc.datos as Record<string, unknown>;
    void _importado;
    await ProcedimientoModel.updateDatos(proc.id, resto as object);
    await BitacoraService.registrar({ dependenciaId: user.dependenciaId, usuarioId: user.id, accion: 'IA_EXTRACCION_DESCARTADA', entidad: 'Procedimiento', entidadId: proc.id });
  },
};
