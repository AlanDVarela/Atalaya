import type { DatosProcedimiento, Paso } from './index';

/** Un dato que la captura necesita, en el orden en que conviene pedirlo. */
export interface ItemCaptura {
  id: string;
  paso: Paso;
  etiqueta: string;
  hecho: boolean;
}

type R = Record<string, any>;
const s = (v: unknown, min = 1) => typeof v === 'string' && v.trim().length >= min;
const n = (v: unknown) => Number(v) > 0;
const lista = (v: unknown): R[] => (Array.isArray(v) ? (v as R[]) : []);

/**
 * La lista ordenada de lo que falta para completar la captura. La usan dos cosas con la misma verdad:
 * la lista de pendientes del formulario manual y la entrevista de la IA (que pregunta por lo primero que falte).
 * Es orientativa; la validación al guardar sigue siendo la de cada paso.
 */
export function checklistCaptura(datos: DatosProcedimiento): ItemCaptura[] {
  const d = datos as R;
  const out: ItemCaptura[] = [];
  const add = (paso: Paso, id: string, etiqueta: string, hecho: boolean) => out.push({ id, paso, etiqueta, hecho });

  const g: R = d.generales ?? {};
  const servicios = g.tipoContratacion === 'SERVICIOS';
  add('generales', 'objeto', 'Qué se va a contratar (objeto)', s(g.objeto, 10));
  add('generales', 'areaRequirente', 'Área requirente', s(g.areaRequirente, 2));
  add('generales', 'justificacion', 'Por qué se necesita (justificación)', s(g.justificacion, 10));
  if (servicios) {
    const sv: R = g.servicio ?? {};
    add('generales', 'objetivo', 'Objetivo del servicio', s(sv.objetivo, 10));
    add('generales', 'formaEntrega', 'Forma de entrega', s(sv.formaEntrega));
    add('generales', 'lugarEntrega', 'Lugar de entrega', s(sv.lugarEntrega));
    add('generales', 'fechaFin', 'Fecha final del contrato', s(sv.fechaFin));
  }

  const partidas = lista(d.partidas);
  add('partidas', 'partidas', 'Al menos una partida, con cantidad y unidad', partidas.some((p) => s(p.descripcion, 3) && n(p.cantidad) && s(p.unidad)));
  if (!servicios) {
    partidas.forEach((p, i) => {
      if (!s(p.descripcion, 3)) return;
      const nombre = `«${String(p.descripcion).trim().slice(0, 40)}»`;
      add('partidas', `espec-${i}`, `Especificaciones técnicas de ${nombre}`, lista(p.especificaciones).some((e) => s(e.concepto, 2) && s(e.requisito)));
      add('partidas', `garantia-${i}`, `Garantía de ${nombre}`, s(p.garantia));
    });
  }

  add('requisitos', 'requisitos', 'Al menos un requisito que deben cumplir los licitantes', lista(d.requisitos).some((r) => s(r.descripcion, 3)));
  if (servicios) add('requisitos', 'experiencia', 'Requisitos de experiencia del licitante', lista(d.experiencia).length > 0);

  const f: R = d.fechas ?? {};
  add('fechas', 'publicacion', 'Fecha de publicación de la convocatoria', s(f.publicacion));
  add('fechas', 'aclaraciones', 'Fecha de la junta de aclaraciones', s(f.aclaraciones));
  add('fechas', 'apertura', 'Fecha de presentación y apertura de propuestas', s(f.apertura));
  add('fechas', 'fallo', 'Fecha del fallo', s(f.fallo));

  const p: R = d.portada ?? {};
  const c: R = d.calendario ?? {};
  const acto = (a: R = {}) => s(a.registroDe) && s(a.registroA) && s(a.horaInicio) && s(a.lugar, 3);
  add('portada', 'numeroProcedimiento', 'Número del procedimiento', s(p.numeroProcedimiento, 3));
  add('portada', 'dependenciaSolicitante', 'Dependencia solicitante', s(p.dependenciaSolicitante, 2));
  add('portada', 'numeroAprovisionamiento', 'Número de aprovisionamiento', s(p.numeroAprovisionamiento));
  add('portada', 'fuenteRecursos', 'Fuente de los recursos', s(p.fuenteRecursos, 3));
  add('portada', 'plazoPreparacionDias', 'Días para preparar la propuesta', n(p.plazoPreparacionDias));
  add('portada', 'contacto', 'Persona de contacto (nombre, teléfono y correo)', s(p.contacto?.nombre, 3) && s(p.contacto?.telefono, 7) && s(p.contacto?.correo, 5));
  add('portada', 'firmante', 'Quién firma la convocatoria (nombre y cargo)', s(p.firmante?.nombre, 3) && s(p.firmante?.cargo, 3));
  add('portada', 'preguntas', 'Recepción de preguntas (fecha límite, hora y medio)', s(c.fechaLimitePreguntas) && s(c.horaLimitePreguntas) && s(c.medioPreguntas, 3));
  add('portada', 'junta', 'Junta de aclaraciones (registro, inicio y lugar)', acto(c.junta));
  add('portada', 'aperturaActo', 'Acto de apertura (registro, inicio y lugar)', acto(c.apertura));
  return out;
}

export const pendientesCaptura = (d: DatosProcedimiento) => checklistCaptura(d).filter((i) => !i.hecho);
