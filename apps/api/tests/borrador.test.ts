import { beforeAll, describe, expect, it } from 'vitest';
import { CSRF, crearDependencia, crearUsuario, entrar, type Navegador } from './helpers';

let n: Navegador;
beforeAll(async () => {
  n = await entrar((await crearUsuario('REQUIRENTE', (await crearDependencia()).id)).email);
});

const crear = async () => (await n.post('/api/procedimientos').set(CSRF).send({ titulo: 'Solicitud para probar borrador' })).body.id as string;

describe('borrador de la captura', () => {
  it('guarda un paso incompleto sin marcarlo como completo', async () => {
    const pid = await crear();
    const r = await n.put(`/api/procedimientos/${pid}/cuestionario/generales?borrador=1`).set(CSRF).send({ generales: { objeto: 'Solo el inicio' } });
    expect(r.status).toBe(200);
    const p = (await n.get(`/api/procedimientos/${pid}`)).body;
    expect(p.pasosCompletos).not.toContain('generales');
    expect(p.datos._borrador.generales.datos.generales.objeto).toBe('Solo el inicio');
  });

  it('el guardado normal sigue exigiendo el paso completo y limpia el borrador', async () => {
    const pid = await crear();
    await n.put(`/api/procedimientos/${pid}/cuestionario/generales?borrador=1`).set(CSRF).send({ generales: { objeto: 'x' } });
    expect((await n.put(`/api/procedimientos/${pid}/cuestionario/generales`).set(CSRF).send({ generales: { objeto: 'x' } })).status).toBe(422);
    const ok = { generales: { objeto: 'Adquisición de equipo de cómputo para oficinas', areaRequirente: 'Tecnologías', justificacion: 'Renovar el equipo obsoleto', tipoContratacion: 'BIENES', contrato: { tipo: 'CERRADO', adjudicacion: 'POR_PARTIDA', metodoEvaluacion: 'BINARIO' } } };
    expect((await n.put(`/api/procedimientos/${pid}/cuestionario/generales`).set(CSRF).send(ok)).status).toBe(200);
    const p = (await n.get(`/api/procedimientos/${pid}`)).body;
    expect(p.pasosCompletos).toContain('generales');
    expect(p.datos._borrador?.generales).toBeUndefined();
  });

  it('rechaza un borrador que no es un objeto', async () => {
    const pid = await crear();
    expect((await n.put(`/api/procedimientos/${pid}/cuestionario/generales?borrador=1`).set(CSRF).send([1, 2])).status).toBe(400);
  });
});
