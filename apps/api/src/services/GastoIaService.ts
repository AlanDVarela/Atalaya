import { Prisma } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import type { Uso } from '../lib/ia/costo';
import { HttpError } from '../lib/errors';

const LLAVE_BLOQUEO = 7_340_001; // candado asesor para serializar reservas de gasto
export const MENSAJE_TOPE = 'Se alcanzó el límite de uso de IA del proyecto.';

const num = (d: Prisma.Decimal | number | null | undefined) => Number(d ?? 0);
/** Inicio del día en México (UTC-6, sin horario de verano desde 2022). */
export function inicioDelDia(ahora = new Date()) {
  const m = 6 * 3600_000;
  return new Date(Math.floor((ahora.getTime() - m) / 86_400_000) * 86_400_000 + m);
}

export const GastoIaService = {
  async gastado(): Promise<number> {
    const r = await prisma.usoIA.aggregate({ _sum: { costoUsd: true }, where: { estado: { in: ['OK', 'RESERVADO'] } } });
    return num(r._sum.costoUsd);
  },

  /**
   * Reserva el costo MÁXIMO posible antes de llamar. Dentro de una transacción con candado, así dos
   * peticiones simultáneas no pueden pasarse del tope juntas. Devuelve el id de la reserva.
   */
  reservar(d: { usuarioId: string; dependenciaId: string; procedimientoId: string; modelo: string; costoMaxUsd: number; funcion?: 'chat' | 'extraccion' | 'rag' | 'entrevista' }): Promise<string> {
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${LLAVE_BLOQUEO})`;
      const r = await tx.usoIA.aggregate({ _sum: { costoUsd: true }, where: { estado: { in: ['OK', 'RESERVADO'] } } });
      if (num(r._sum.costoUsd) + d.costoMaxUsd > env.IA_TOPE_USD) throw new HttpError(429, MENSAJE_TOPE, undefined, 'IA_TOPE');
      const u = await tx.usoIA.create({
        data: {
          usuarioId: d.usuarioId, dependenciaId: d.dependenciaId, procedimientoId: d.procedimientoId, funcion: d.funcion ?? 'chat',
          modelo: d.modelo, costoUsd: d.costoMaxUsd, estado: 'RESERVADO',
        },
      });
      return u.id;
    });
  },

  confirmar: (id: string, uso: Uso, costoUsd: number) =>
    prisma.usoIA.update({
      where: { id },
      data: {
        estado: 'OK', costoUsd, inputTokens: uso.inputTokens, outputTokens: uso.outputTokens,
        cacheWriteTokens: uso.cacheWriteTokens, cacheReadTokens: uso.cacheReadTokens,
      },
    }),

  /** La llamada falló: no se cuenta costo. */
  fallar: (id: string) => prisma.usoIA.update({ where: { id }, data: { estado: 'FALLIDO', costoUsd: 0 } }),

  /** Respuesta servida desde la caché: costo 0, queda registrada para el panel. */
  registrarDesdeCache: (d: { usuarioId: string; dependenciaId: string; procedimientoId: string; modelo: string }) =>
    prisma.usoIA.create({ data: { ...d, funcion: 'chat', costoUsd: 0, desdeCacheRespuesta: true, estado: 'OK' } }),

  registrarOcr: (d: { usuarioId: string; dependenciaId: string; procedimientoId: string }) =>
    prisma.usoIA.create({ data: { ...d, funcion: 'ocr', modelo: 'tesseract', costoUsd: 0, estado: 'OK' } }),

  async mensajesHoy(usuarioId: string) {
    return prisma.mensajeIA.count({ where: { usuarioId, rol: 'user', desdeCache: false, creadoEn: { gte: inicioDelDia() } } });
  },

  /** Panel de consumo: gasto contra el tope y desglose por función y por día. */
  async resumen() {
    const gastado = await this.gastado();
    const filas = await prisma.usoIA.findMany({ where: { estado: 'OK' }, orderBy: { creadoEn: 'asc' } });
    const porFuncion = new Map<string, { funcion: string; llamadas: number; desdeCache: number; costoUsd: number }>();
    const porDia = new Map<string, { dia: string; llamadas: number; costoUsd: number }>();
    for (const f of filas) {
      const pf = porFuncion.get(f.funcion) ?? { funcion: f.funcion, llamadas: 0, desdeCache: 0, costoUsd: 0 };
      pf.llamadas++;
      if (f.desdeCacheRespuesta) pf.desdeCache++;
      pf.costoUsd += num(f.costoUsd);
      porFuncion.set(f.funcion, pf);
      const dia = new Date(f.creadoEn.getTime() - 6 * 3600_000).toISOString().slice(0, 10);
      const pd = porDia.get(dia) ?? { dia, llamadas: 0, costoUsd: 0 };
      pd.llamadas++;
      pd.costoUsd += num(f.costoUsd);
      porDia.set(dia, pd);
    }
    const r6 = (n: number) => Math.round(n * 1e6) / 1e6;
    return {
      modo: env.IA_MODO,
      modelo: env.IA_MODELO,
      topeUsd: env.IA_TOPE_USD,
      gastadoUsd: r6(gastado),
      porcentaje: Math.min(100, Math.round((gastado / env.IA_TOPE_USD) * 1000) / 10),
      avisoOchentaPorCiento: gastado >= env.IA_TOPE_USD * 0.8,
      topeAlcanzado: gastado >= env.IA_TOPE_USD,
      porFuncion: [...porFuncion.values()].map((x) => ({ ...x, costoUsd: r6(x.costoUsd) })),
      porDia: [...porDia.values()].map((x) => ({ ...x, costoUsd: r6(x.costoUsd) })),
    };
  },
};
