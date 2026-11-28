import precios from '../../config/precios-ia.json';
import { HttpError } from '../errors';

export interface Uso {
  inputTokens: number;
  outputTokens: number;
  cacheWriteTokens: number;
  cacheReadTokens: number;
}
interface Precio {
  entrada: number;
  salida: number;
  escrituraCache5m: number;
  lecturaCache: number;
  umbralLargo: number;
  multiplicadorLargo: number;
}

export function precioDe(modelo: string): Precio {
  const p = (precios.modelos as Record<string, Precio>)[modelo];
  if (!p) throw new HttpError(500, `No hay precios configurados para el modelo ${modelo} (src/config/precios-ia.json)`);
  return p;
}

const redondear = (n: number) => Math.round(n * 1e6) / 1e6;

/** Costo real en USD a partir del objeto `usage` de la respuesta. */
export function costoUsd(modelo: string, u: Uso): number {
  const p = precioDe(modelo);
  const prompt = u.inputTokens + u.cacheWriteTokens + u.cacheReadTokens;
  const k = prompt > p.umbralLargo ? p.multiplicadorLargo : 1;
  const m = 1e-6 * k;
  return redondear(
    u.inputTokens * p.entrada * m + u.cacheWriteTokens * p.escrituraCache5m * m + u.cacheReadTokens * p.lecturaCache * m + u.outputTokens * p.salida * 1e-6 * k,
  );
}

/** Estimación sin red y deliberadamente alta (el tokenizador nuevo cuenta ~30 % más que el anterior). */
export const estimarTokens = (texto: string) => Math.ceil(texto.length / 2.5);

/** Costo máximo posible de una llamada: toda la entrada como escritura de caché + la salida completa. */
export function costoMaximoEstimado(modelo: string, tokensEntrada: number, maxSalida: number): number {
  const p = precioDe(modelo);
  const k = tokensEntrada > p.umbralLargo ? p.multiplicadorLargo : 1;
  return redondear(tokensEntrada * Math.max(p.entrada, p.escrituraCache5m) * 1e-6 * k + maxSalida * p.salida * 1e-6 * k);
}
