import { PASOS } from '@licitaia/shared';
import type { ProcedimientoResumen } from './api';

export type EstadoPanel = 'BORRADOR' | 'EN_REVISION' | 'AUTORIZADO';

/**
 * Estado de un procedimiento para el Panel, calculado desde el estado de sus documentos.
 * "Con observaciones" aún no existe como estado: llega en la siguiente iteración.
 */
export function estadoPanel(p: Pick<ProcedimientoResumen, 'documentos'>): EstadoPanel {
  const e = p.documentos.map((d) => d.estado);
  if (e.length >= 3 && e.every((x) => x === 'AUTORIZADO')) return 'AUTORIZADO';
  if (e.some((x) => x === 'EN_REVISION_TECNICA' || x === 'EN_REVISION_JURIDICA' || x === 'PENDIENTE_AUTORIZACION')) return 'EN_REVISION';
  return 'BORRADOR';
}

/** Estado para mostrar en una tarjeta o fila: el de la etapa más avanzada de sus documentos (o «en captura» si no hay). */
export const estadoVisible = (p: Pick<ProcedimientoResumen, 'documentos' | 'estado'>): string => (p.documentos.length ? estadoPanel(p) : p.estado);

export const avance = (p: Pick<ProcedimientoResumen, 'pasosCompletos'>) => Math.round((p.pasosCompletos.length / PASOS.length) * 100);
