import { LEGAL } from '@licitaia/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma';
import { CSRF, crearDependencia, crearUsuario, entrar } from './helpers';

let dep: Awaited<ReturnType<typeof crearDependencia>>;
beforeAll(async () => { dep = await crearDependencia(); });

describe('aceptación de términos y aviso de privacidad', () => {
  it('sin aceptar no se puede usar la plataforma; al aceptar queda la versión y se libera', async () => {
    const u = await crearUsuario('REQUIRENTE', dep.id, { sinAceptarLegal: true });
    const n = await entrar(u.email);
    const bloqueado = await n.get('/api/procedimientos');
    expect(bloqueado.status).toBe(403);
    expect(bloqueado.body.codigo).toBe('LEGAL_PENDIENTE');
    const me = await n.get('/api/auth/me');
    expect(me.body.usuario.legalPendiente).toEqual(['TERMINOS', 'PRIVACIDAD']);
    expect((await n.post('/api/auth/aceptar-legal').set(CSRF)).status).toBe(204);
    expect((await n.get('/api/procedimientos')).status).toBe(200);
    const filas = await prisma.aceptacionLegal.findMany({ where: { usuarioId: u.id } });
    expect(filas.map((f) => `${f.documento}@${f.version}`).sort()).toEqual([`PRIVACIDAD@${LEGAL.PRIVACIDAD.version}`, `TERMINOS@${LEGAL.TERMINOS.version}`]);
    expect((await prisma.bitacora.findMany({ where: { entidadId: u.id, accion: 'LEGAL_ACEPTADO' } })).length).toBe(1);
  });

  it('si cambia la versión de un documento, vuelve a pedirse', async () => {
    const u = await crearUsuario('TECNICO', dep.id);
    await prisma.aceptacionLegal.updateMany({ where: { usuarioId: u.id, documento: 'PRIVACIDAD' }, data: { version: '0.0-anterior' } });
    const n = await entrar(u.email);
    expect((await n.get('/api/procedimientos')).body.codigo).toBe('LEGAL_PENDIENTE');
    expect((await n.get('/api/auth/me')).body.usuario.legalPendiente).toEqual(['PRIVACIDAD']);
  });
});

describe('sesiones, preferencias y políticas', () => {
  it('lista las sesiones, marca la actual y permite cerrar una remota', async () => {
    const u = await crearUsuario('REQUIRENTE', dep.id);
    const a = await entrar(u.email);
    const b = await entrar(u.email);
    const lista = (await a.get('/api/auth/sesiones')).body as { id: string; actual: boolean; activa: boolean }[];
    expect(lista.filter((s) => s.activa)).toHaveLength(2);
    const otra = lista.find((s) => !s.actual)!;
    expect(lista.filter((s) => s.actual)).toHaveLength(1);
    expect((await a.delete(`/api/auth/sesiones/${otra.id}`).set(CSRF)).status).toBe(204);
    expect(((await a.get('/api/auth/sesiones')).body as { activa: boolean }[]).filter((s) => s.activa)).toHaveLength(1);
    void b;
    // no se pueden cerrar las sesiones de otra persona
    const x = await crearUsuario('TECNICO', dep.id);
    const nx = await entrar(x.email);
    expect((await nx.delete(`/api/auth/sesiones/${otra.id}`).set(CSRF)).status).toBe(404);
  });

  it('guarda preferencias válidas, rechaza las inválidas y expone las políticas fijas', async () => {
    const u = await crearUsuario('JURIDICO', dep.id);
    const n = await entrar(u.email);
    const ok = await n.put('/api/auth/preferencias').set(CSRF).send({ textoTamano: 'grande', altoContraste: true, notificaciones: { vencimientos: false } });
    expect(ok.status).toBe(200);
    const me = (await n.get('/api/auth/me')).body;
    expect(me.preferencias).toMatchObject({ textoTamano: 'grande', altoContraste: true, notificaciones: { vencimientos: false, asignaciones: true } });
    expect(me.politicas).toMatchObject({ mfaObligatorio: true });
    expect(me.politicas.inactividadMinutos).toBeGreaterThan(0);
    expect((await n.put('/api/auth/preferencias').set(CSRF).send({ textoTamano: 'gigante' })).status).toBe(422);
  });

  it('el cierre por inactividad queda en la bitácora con su propio evento', async () => {
    const u = await crearUsuario('REQUIRENTE', dep.id);
    const n = await entrar(u.email);
    expect((await n.post('/api/auth/logout').set(CSRF).send({ motivo: 'INACTIVIDAD' })).status).toBe(204);
    expect((await prisma.bitacora.findMany({ where: { entidadId: u.id, accion: 'LOGOUT_INACTIVIDAD' } })).length).toBe(1);
  });
});

describe('derechos ARCO, incidentes y mis datos', () => {
  it('registra el trámite con folio sin dejar el detalle en la bitácora y lo ve el administrador', async () => {
    const admin = await crearUsuario('ADMIN', dep.id);
    const u = await crearUsuario('TECNICO', dep.id);
    const n = await entrar(u.email);
    expect((await n.post('/api/tramites').set(CSRF).send({ tipo: 'ARCO_ACCESO', detalle: 'corto' })).status).toBe(422);
    const r = await n.post('/api/tramites').set(CSRF).send({ tipo: 'INCIDENTE_SEGURIDAD', detalle: 'Detecté un acceso extraño desde otro equipo de mi oficina' });
    expect(r.status).toBe(201);
    expect(r.body.folio).toMatch(/^TRM-\d{4}-[0-9A-F]{6}$/);
    const ev = await prisma.bitacora.findMany({ where: { entidadId: r.body.id } });
    expect(JSON.stringify(ev)).not.toContain('acceso extraño');
    expect(((await n.get('/api/tramites')).body as unknown[]).length).toBe(1);
    expect((await n.get('/api/admin/tramites')).status).toBe(403);
    const na = await entrar(admin.email);
    const todos = (await na.get('/api/admin/tramites')).body as { id: string; detalle: string }[];
    expect(todos.some((t) => t.id === r.body.id && t.detalle.includes('acceso extraño'))).toBe(true);
    expect((await na.patch(`/api/admin/tramites/${r.body.id}`).set(CSRF).send({ estado: 'ATENDIDO' })).status).toBe(204);
  });

  it('mis datos solo trae lo de la propia persona y nunca hashes', async () => {
    const u = await crearUsuario('CONTROL_INTERNO', dep.id);
    const n = await entrar(u.email);
    const r = await n.get('/api/auth/mis-datos');
    expect(r.status).toBe(200);
    expect(r.body.identidad).toMatchObject({ correo: u.email, rol: 'CONTROL_INTERNO' });
    expect(JSON.stringify(r.body)).not.toMatch(/argon2|passwordHash|tokenVersion|hash/i);
  });
});

describe('clasificación de la información y auditoría de consultas', () => {
  it('cambia la clasificación solo el área requirente, queda en bitácora, y las consultas no se repiten', async () => {
    const req = await crearUsuario('REQUIRENTE', dep.id);
    const tec = await crearUsuario('TECNICO', dep.id);
    const n = await entrar(req.email);
    const id = (await n.post('/api/procedimientos').set(CSRF).send({ titulo: 'Compra con clasificación' })).body.id as string;
    expect((await n.get(`/api/procedimientos/${id}`)).body.clasificacion).toBe('RESERVADA');
    expect((await n.patch(`/api/procedimientos/${id}/clasificacion`).set(CSRF).send({ clasificacion: 'CONFIDENCIAL' })).status).toBe(200);
    expect((await n.patch(`/api/procedimientos/${id}/clasificacion`).set(CSRF).send({ clasificacion: 'SECRETA' })).status).toBe(422);
    const nt = await entrar(tec.email);
    expect((await nt.patch(`/api/procedimientos/${id}/clasificacion`).set(CSRF).send({ clasificacion: 'PUBLICA' })).status).toBe(403);
    expect((await prisma.bitacora.findMany({ where: { entidadId: id, accion: 'CLASIFICACION_CAMBIADA' } })).length).toBe(1);
    await n.get(`/api/procedimientos/${id}`);
    await n.get(`/api/procedimientos/${id}`);
    expect((await prisma.bitacora.findMany({ where: { entidadId: id, accion: 'PROCEDIMIENTO_CONSULTADO' } })).length).toBe(1);
  });
});
