import { describe, expect, it } from 'vitest';
import { cancelar, liberar, registrar } from '../src/lib/cancelaciones';
import { CSRF, crearDependencia, crearUsuario, entrar } from './helpers';

const ID = '6f1c0d3e-8a52-4b9e-9c61-2b7f4d0a1e55';

describe('cancelación de preguntas', () => {
  it('cancelar aborta la pregunta en curso de ese usuario', () => {
    const ac = registrar(ID, 'u1');
    expect(ac.signal.aborted).toBe(false);
    cancelar(ID, 'u1');
    expect(ac.signal.aborted).toBe(true);
    liberar(ID);
  });
  it('nadie puede cancelar la pregunta de otro usuario', () => {
    const id = '7a2d1e4f-9b63-4c0f-8d72-3c8a5e1b2f66';
    const ac = registrar(id, 'u1');
    cancelar(id, 'u2');
    expect(ac.signal.aborted).toBe(false);
    liberar(id);
  });
  it('si la cancelación llega antes que la pregunta, esta nace cancelada', () => {
    const id = '8b3e2f50-ac74-4d10-9e83-4d9b6f2c3077';
    cancelar(id, 'u1');
    expect(registrar(id, 'u1').signal.aborted).toBe(true);
    liberar(id);
  });
  it('el endpoint responde 204, exige sesión y rechaza ids inválidos', async () => {
    const u = await crearUsuario('REQUIRENTE', (await crearDependencia()).id);
    const n = await entrar(u.email);
    expect((await n.post('/api/ia/asistente/cancelar').set(CSRF).send({ peticionId: ID })).status).toBe(204);
    expect((await n.post('/api/ia/asistente/cancelar').set(CSRF).send({ peticionId: 'no-es-uuid' })).status).toBe(422);
    const admin = await entrar((await crearUsuario('ADMIN', (await crearDependencia()).id)).email);
    expect((await admin.post('/api/ia/asistente/cancelar').set(CSRF).send({ peticionId: ID })).status).toBe(403);
  });
});
