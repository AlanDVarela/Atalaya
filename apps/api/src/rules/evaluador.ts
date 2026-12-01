import type { Alerta, DatosProcedimiento, Paso, Severidad } from '@licitaia/shared';
import reglasJson from './reglas.json';

type Check =
  | { tipo: 'noVacio'; ruta: string }
  | { tipo: 'minItems'; ruta: string; min: number }
  | { tipo: 'cadaItem'; ruta: string; si: Record<string, unknown>; noVacio: string }
  | { tipo: 'partidasConRequisitoTecnico' }
  | { tipo: 'ordenFechas'; rutas: string[] }
  | { tipo: 'textoRestrictivo'; ruta: string; campo: string }
  | { tipo: 'partidasConEspecificaciones' }
  | { tipo: 'partidasConGarantia' }
  | { tipo: 'experienciaEnServicios' }
  | { tipo: 'registroDiezMinutos' }
  | { tipo: 'plazoDeclarado' }
  | { tipo: 'limitePreguntasEnOrden' };

export interface Regla {
  id: string;
  descripcion: string;
  severidad: Severidad;
  fundamento: string | null;
  /** Paso de la captura donde se corrige. */
  paso: Paso;
  check: Check;
}

const get = (obj: unknown, ruta: string): unknown =>
  ruta.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), obj);

const vacio = (v: unknown) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
const lista = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);

const esServicio = (d: DatosProcedimiento) => d.generales?.tipoContratacion === 'SERVICIOS';

/** Devuelve true si la regla se cumple. */
function cumple(c: Check, d: DatosProcedimiento): boolean {
  switch (c.tipo) {
    case 'noVacio':
      return !vacio(get(d, c.ruta));
    case 'minItems':
      return lista(get(d, c.ruta)).length >= c.min;
    case 'cadaItem':
      return lista(get(d, c.ruta))
        .filter((it) => Object.entries(c.si).every(([k, v]) => it[k] === v))
        .every((it) => !vacio(it[c.noVacio]));
    case 'partidasConRequisitoTecnico':
      return lista(d.partidas).length === 0 || lista(d.requisitos).some((r) => r.categoria === 'TECNICO');
    case 'ordenFechas': {
      const fechas = c.rutas.map((r) => get(d, r)).filter((f): f is string => typeof f === 'string');
      if (fechas.length < c.rutas.length) return true; // faltantes: lo cubre la captura, no el orden
      return fechas.every((f, i) => i === 0 || fechas[i - 1]! < f);
    }
    case 'partidasConEspecificaciones':
      return esServicio(d) || lista(d.partidas).every((p) => lista(p.especificaciones).length > 0);
    case 'partidasConGarantia':
      return esServicio(d) || lista(d.partidas).every((p) => !vacio(p.garantia));
    case 'experienciaEnServicios':
      return !esServicio(d) || lista(d.experiencia).length > 0;
    case 'registroDiezMinutos': {
      // V-04: el registro termina 10 min antes del inicio. Solo se juzga si ya se capturó el calendario.
      const actos = [d.calendario?.junta, d.calendario?.apertura].filter((a): a is NonNullable<typeof a> => !!a);
      const min = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
      return actos.every((a) => min(a.horaInicio) - min(a.registroA) === 10);
    }
    case 'plazoDeclarado': {
      // V-01: la convención de conteo es POR CONFIRMAR con Derecho; se aceptan días naturales y contando ambos extremos.
      const dec = d.portada?.plazoPreparacionDias;
      const { publicacion: pub, apertura: ape } = d.fechas ?? {};
      if (!dec || !pub || !ape) return true;
      const dias = Math.round((Date.parse(ape) - Date.parse(pub)) / 86_400_000);
      return dec === dias || dec === dias + 1;
    }
    case 'limitePreguntasEnOrden': {
      const lim = d.calendario?.fechaLimitePreguntas;
      const { publicacion: pub, aclaraciones: jun } = d.fechas ?? {};
      if (!lim || !pub || !jun) return true;
      return pub <= lim && lim < jun;
    }
    case 'textoRestrictivo':
      return !lista(get(d, c.ruta)).some((it) => {
        const t = String(it[c.campo] ?? '');
        return /\b(marca|modelo)\s+\S+/i.test(t) && !/equivalente/i.test(t);
      });
  }
}

/** Claves de `datos` que llena cada paso de la captura. */
const CLAVES_PASO: Record<Paso, string[]> = {
  generales: ['generales'], partidas: ['partidas'], requisitos: ['requisitos', 'obligaciones', 'experiencia'], fechas: ['fechas'], portada: ['portada', 'calendario'],
};
const lleno = (v: unknown): boolean => (Array.isArray(v) ? v.length > 0 : v && typeof v === 'object' ? Object.keys(v).length > 0 : !vacio(v));

/** Pasos de la captura que ya tienen algo guardado. */
export const pasosCapturados = (d: DatosProcedimiento): Paso[] =>
  (Object.keys(CLAVES_PASO) as Paso[]).filter((p) => CLAVES_PASO[p].some((k) => lleno((d as Record<string, unknown>)[k])));

/**
 * Alertas para mostrar a la persona: solo de los pasos que ya capturó. Un expediente vacío no tiene nada que validar;
 * conforme se guardan los pasos aparecen las alertas de cada uno. (La generación de documentos sigue usando `evaluar`.)
 */
export function evaluarCapturado(d: DatosProcedimiento, reglas: Regla[] = reglasJson as Regla[]): Alerta[] {
  const hechos = new Set(pasosCapturados(d));
  return evaluar(d, reglas.filter((r) => hechos.has(r.paso)));
}

export function evaluar(d: DatosProcedimiento, reglas: Regla[] = reglasJson as Regla[]): Alerta[] {
  return reglas
    .filter((r) => !cumple(r.check, d))
    .map((r) => ({ reglaId: r.id, severidad: r.severidad, mensaje: r.descripcion, fundamento: r.fundamento, paso: r.paso }));
}
