/**
 * @manual — ÚNICA prueba que llama a la API real de Claude. Desactivada por defecto.
 *
 *   IA_PRUEBA_REAL=1 IA_MODO=real ANTHROPIC_API_KEY=... npx vitest run tests/ia.manual.test.ts
 *   (dentro del contenedor de la API, con TEST_DATABASE_URL; necesita tests/fixtures/Base-2026-11-20.pdf)
 *
 * Hace UNA pregunta ("¿Cuál es el calendario?") sobre la base del 20-nov e imprime el usage y el costo calculado.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { env } from '../src/config/env';
import { prisma } from '../src/config/prisma';
import { herramientasOcr } from '../src/lib/ocr/herramientas';
import { procesarSiguiente } from '../src/services/WorkerOcr';
import { sembrarPreguntas } from '../prisma/seedPreguntas';
import { CSRF, crearDependencia, crearUsuario, entrar } from './helpers';

const PDF = join(import.meta.dirname, 'fixtures/Base-2026-11-20.pdf');
const activa = process.env.IA_PRUEBA_REAL === '1' && env.IA_MODO === 'real' && existsSync(PDF) && (await herramientasOcr()).ok;

describe.skipIf(!activa)('@manual Claude real', () => {
  it('¿Cuál es el calendario? sobre Base-2026-11-20.pdf', async () => {
    await sembrarPreguntas(prisma);
    const dep = await crearDependencia();
    const u = await crearUsuario('REQUIRENTE', dep.id);
    const n = await entrar(u.email);
    const pid = (await n.post('/api/procedimientos').set(CSRF).send({ titulo: 'Prueba manual de IA' })).body.id as string;
    await n.post(`/api/procedimientos/${pid}/archivos`).set(CSRF).attach('archivo', readFileSync(PDF), 'Base-2026-11-20.pdf');
    while (await procesarSiguiente());

    const r = await n.post('/api/ia/chat').set(CSRF).send({ procedimientoId: pid, preguntaId: 'calendario' });
    console.log('RESPUESTA:', r.body.mensaje?.contenido);
    console.log('USAGE:', JSON.stringify(r.body.uso), '| MODELO:', env.IA_MODELO, '| COSTO USD:', r.body.costoUsd);
    expect(r.status).toBe(200);
    expect(r.body.mensaje.contenido).toMatch(/\[(D\d+ )?p\. \d+\]/);
  }, 900_000);
});
