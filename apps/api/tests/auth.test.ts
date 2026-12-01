import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma';
import { UsuarioAdminService } from '../src/services/UsuarioAdminService';
import { CSRF, PASSWORD, app, cookiesDe, crearDependencia, crearUsuario, entrar, navegador, unico } from './helpers';

let dep: Awaited<ReturnType<typeof crearDependencia>>;
let depB: Awaited<ReturnType<typeof crearDependencia>>;
beforeAll(async () => {
  dep = await crearDependencia();
  depB = await crearDependencia();
});

describe('inicio de sesión', () => {
  it('correcto: pone las dos cookies y el cuerpo no trae tokens ni hashes', async () => {
    const u = await crearUsuario('REQUIRENTE', dep.id);
    const r = await request(app).post('/api/auth/login').set(CSRF).send({ email: u.email, password: PASSWORD });
    expect(r.status).toBe(200);
    expect(r.body.usuario).toMatchObject({ email: u.email, rol: 'REQUIRENTE' });
    const c = cookiesDe(r);
    expect(c.licitaia_access).toBeTruthy();
    expect(c.licitaia_refresh).toBeTruthy();
    const texto = JSON.stringify(r.body);
    expect(texto).not.toContain(c.licitaia_access!);
    expect(texto).not.toContain(c.licitaia_refresh!);
    expect(texto).not.toMatch(/argon2|passwordHash|tokenVersion/);
    const cookies = (r.headers['set-cookie'] as unknown as string[]).join(' ');
    expect(cookies).toMatch(/HttpOnly/i);
    expect(cookies).toMatch(/SameSite=Lax/i);
  });

  it('incorrecto: mismo mensaje y mismo estado para contraseña errónea y correo inexistente', async () => {
    const u = await crearUsuario('REQUIRENTE', dep.id);
    const mala = await request(app).post('/api/auth/login').set(CSRF).send({ email: u.email, password: 'otra-clave-incorrecta' });
    const noExiste = await request(app).post('/api/auth/login').set(CSRF).send({ email: `${unico('x')}@test.local`, password: PASSWORD });
    expect(mala.status).toBe(401);
    expect(noExiste.status).toBe(401);
    expect(mala.body).toEqual(noExiste.body);
    expect(mala.body.error).toBe('Correo o contraseña incorrectos');
  });

  it('un usuario desactivado recibe el mismo mensaje genérico', async () => {
    const u = await crearUsuario('REQUIRENTE', dep.id);
    await prisma.usuario.update({ where: { id: u.id }, data: { activo: false } });
    const r = await request(app).post('/api/auth/login').set(CSRF).send({ email: u.email, password: PASSWORD });
    expect(r.status).toBe(401);
    expect(r.body.error).toBe('Correo o contraseña incorrectos');
  });

  it('cinco fallos seguidos bloquean temporalmente, incluso con la contraseña correcta', async () => {
    const u = await crearUsuario('REQUIRENTE', dep.id);
    for (let i = 0; i < 5; i++) {
      const r = await request(app).post('/api/auth/login').set(CSRF).send({ email: u.email, password: 'mala-mala-mala' });
      expect(r.status).toBe(401);
    }
    const bloqueado = await request(app).post('/api/auth/login').set(CSRF).send({ email: u.email, password: PASSWORD });
    expect(bloqueado.status).toBe(429);
    expect(bloqueado.body.codigo).toBe('LOGIN_BLOQUEADO');
  });

  it('el bloqueo se aplica también a correos inexistentes (no revela cuentas)', async () => {
    const email = `${unico('fantasma')}@test.local`;
    for (let i = 0; i < 5; i++) await request(app).post('/api/auth/login').set(CSRF).send({ email, password: 'x-x-x-x-x-x' });
    const r = await request(app).post('/api/auth/login').set(CSRF).send({ email, password: 'x-x-x-x-x-x' });
    expect(r.status).toBe(429);
  });

  it('registra en la bitácora login correcto y fallido sin contraseñas ni tokens', async () => {
    const u = await crearUsuario('REQUIRENTE', dep.id);
    await request(app).post('/api/auth/login').set(CSRF).send({ email: u.email, password: 'mala-mala-mala' });
    await request(app).post('/api/auth/login').set(CSRF).send({ email: u.email, password: PASSWORD });
    const ev = await prisma.bitacora.findMany({ where: { usuarioId: u.id } });
    expect(ev.map((e) => e.accion)).toEqual(expect.arrayContaining(['LOGIN_FALLIDO', 'LOGIN']));
    const todo = JSON.stringify(ev);
    expect(todo).not.toContain('mala-mala-mala');
    expect(todo).not.toContain(PASSWORD);
  });
});

describe('CSRF', () => {
  it('rechaza peticiones que modifican datos sin X-Requested-With', async () => {
    const u = await crearUsuario('REQUIRENTE', dep.id);
    const r = await request(app).post('/api/auth/login').send({ email: u.email, password: PASSWORD });
    expect(r.status).toBe(403);
  });
});

describe('refresh rotatorio', () => {
  it('cada refresco emite un token nuevo y el anterior deja de servir', async () => {
    const u = await crearUsuario('REQUIRENTE', dep.id);
    const login = await request(app).post('/api/auth/login').set(CSRF).send({ email: u.email, password: PASSWORD });
    const viejo = cookiesDe(login).licitaia_refresh!;

    const r1 = await request(app).post('/api/auth/refresh').set(CSRF).set('Cookie', `licitaia_refresh=${viejo}`);
    expect(r1.status).toBe(200);
    const nuevo = cookiesDe(r1).licitaia_refresh!;
    expect(nuevo).toBeTruthy();
    expect(nuevo).not.toBe(viejo);

    const reuso = await request(app).post('/api/auth/refresh').set(CSRF).set('Cookie', `licitaia_refresh=${viejo}`);
    expect(reuso.status).toBe(401);
    const ev = await prisma.bitacora.findMany({ where: { usuarioId: u.id, accion: 'REFRESH_REVOCADO' } });
    expect(ev.length).toBe(1);

    const r2 = await request(app).post('/api/auth/refresh').set(CSRF).set('Cookie', `licitaia_refresh=${nuevo}`);
    expect(r2.status).toBe(200);
  });

  it('sin cookie de refresh no hay sesión', async () => {
    const r = await request(app).post('/api/auth/refresh').set(CSRF);
    expect(r.status).toBe(401);
  });

  it('logout revoca el refresh', async () => {
    const u = await crearUsuario('REQUIRENTE', dep.id);
    const login = await request(app).post('/api/auth/login').set(CSRF).send({ email: u.email, password: PASSWORD });
    const refresh = cookiesDe(login).licitaia_refresh!;
    const out = await request(app).post('/api/auth/logout').set(CSRF).set('Cookie', `licitaia_refresh=${refresh}`);
    expect(out.status).toBe(204);
    const r = await request(app).post('/api/auth/refresh').set(CSRF).set('Cookie', `licitaia_refresh=${refresh}`);
    expect(r.status).toBe(401);
  });
});

describe('invalidación inmediata (tokenVersion)', () => {
  it('desactivar a un usuario invalida su sesión aunque el access token siga vigente', async () => {
    const admin = await crearUsuario('ADMIN', dep.id);
    const u = await crearUsuario('REQUIRENTE', dep.id);
    const navU = await entrar(u.email);
    expect((await navU.get('/api/procedimientos')).status).toBe(200);

    const navA = await entrar(admin.email);
    const d = await navA.post(`/api/usuarios/${u.id}/desactivar`).set(CSRF);
    expect(d.status).toBe(200);

    const r = await navU.get('/api/procedimientos');
    expect(r.status).toBe(401);
    // y tampoco puede renovar la sesión
    const rf = await navU.post('/api/auth/refresh').set(CSRF);
    expect(rf.status).toBe(401);
  });

  it('cambiar el rol surte efecto de inmediato', async () => {
    const admin = await crearUsuario('ADMIN', dep.id);
    const u = await crearUsuario('REQUIRENTE', dep.id);
    const navU = await entrar(u.email);
    const navA = await entrar(admin.email);
    const r = await navA.patch(`/api/usuarios/${u.id}/rol`).set(CSRF).send({ rol: 'JURIDICO' });
    expect(r.status).toBe(200);
    expect((await navU.get('/api/procedimientos')).status).toBe(401);
    const de_nuevo = await entrar(u.email);
    expect((await de_nuevo.get('/api/auth/me')).body.usuario.rol).toBe('JURIDICO');
  });
});

describe('permisos y aislamiento', () => {
  it('un REQUIRENTE no puede usar endpoints de ADMIN', async () => {
    const u = await crearUsuario('REQUIRENTE', dep.id);
    const n = await entrar(u.email);
    expect((await n.get('/api/usuarios')).status).toBe(403);
    expect((await n.post('/api/usuarios').set(CSRF).send({})).status).toBe(403);
    expect((await n.get('/api/dependencias')).status).toBe(403);
  });

  it('el ADMIN no ve ni toca procedimientos', async () => {
    const a = await crearUsuario('ADMIN', dep.id);
    const n = await entrar(a.email);
    expect((await n.get('/api/procedimientos')).status).toBe(403);
    expect((await n.post('/api/procedimientos').set(CSRF).send({ titulo: 'Intento del ADMIN' })).status).toBe(403);
  });

  it('CONTROL_INTERNO es solo lectura y ve la bitácora', async () => {
    const c = await crearUsuario('CONTROL_INTERNO', dep.id);
    const n = await entrar(c.email);
    expect((await n.get('/api/procedimientos')).status).toBe(200);
    expect((await n.post('/api/procedimientos').set(CSRF).send({ titulo: 'No debería' })).status).toBe(403);
    expect((await n.get('/api/bitacora')).status).toBe(200);
  });

  it('un REQUIRENTE no ve la bitácora', async () => {
    const u = await crearUsuario('REQUIRENTE', dep.id);
    expect((await (await entrar(u.email)).get('/api/bitacora')).status).toBe(403);
  });

  it('un usuario de otra dependencia no ve el procedimiento (404) ni lo lista', async () => {
    const a = await crearUsuario('REQUIRENTE', dep.id);
    const b = await crearUsuario('REQUIRENTE', depB.id);
    const na = await entrar(a.email);
    const creado = await na.post('/api/procedimientos').set(CSRF).send({ titulo: 'Adquisición de pruebas' });
    expect(creado.status).toBe(201);
    const id = creado.body.id as string;

    const nb = await entrar(b.email);
    expect((await nb.get(`/api/procedimientos/${id}`)).status).toBe(404);
    expect((await nb.get(`/api/procedimientos/${id}/alertas`)).status).toBe(404);
    const lista = await nb.get('/api/procedimientos');
    expect(lista.body.map((p: { id: string }) => p.id)).not.toContain(id);
    expect((await na.get(`/api/procedimientos/${id}`)).status).toBe(200);
  });
});

describe('administración de usuarios', () => {
  it('crea un usuario con contraseña temporal que se muestra una sola vez', async () => {
    const admin = await crearUsuario('ADMIN', dep.id);
    const n = await entrar(admin.email);
    const email = `${unico('nuevo')}@test.local`;
    const r = await n.post('/api/usuarios').set(CSRF).send({ email: email.toUpperCase(), nombre: 'Persona Nueva', rol: 'TECNICO', dependenciaId: dep.id });
    expect(r.status).toBe(201);
    const temporal = r.body.passwordTemporal as string;
    expect(temporal.length).toBeGreaterThanOrEqual(12);
    expect(r.body.usuario).toMatchObject({ email, rol: 'TECNICO', debeCambiarPassword: true });

    const lista = await n.get('/api/usuarios');
    const texto = JSON.stringify(lista.body);
    expect(texto).not.toContain(temporal);
    expect(texto).not.toMatch(/argon2|passwordHash|tokenVersion/);

    const ev = await prisma.bitacora.findMany({ where: { entidadId: r.body.usuario.id } });
    expect(ev.map((e) => e.accion)).toContain('USUARIO_CREADO');
    expect(JSON.stringify(ev)).not.toContain(temporal);

    const duplicado = await n.post('/api/usuarios').set(CSRF).send({ email, nombre: 'Otra', rol: 'TECNICO', dependenciaId: dep.id });
    expect(duplicado.status).toBe(409);
  });

  it('restablecer contraseña cierra sesiones y obliga a cambiarla', async () => {
    const admin = await crearUsuario('ADMIN', dep.id);
    const u = await crearUsuario('TECNICO', dep.id);
    const nu = await entrar(u.email);
    const na = await entrar(admin.email);
    const r = await na.post(`/api/usuarios/${u.id}/restablecer-password`).set(CSRF);
    expect(r.status).toBe(200);
    expect((await nu.get('/api/procedimientos')).status).toBe(401);
    const nuevo = await entrar(u.email, r.body.passwordTemporal);
    expect((await nuevo.get('/api/procedimientos')).body).toMatchObject({ codigo: 'DEBE_CAMBIAR_PASSWORD' });
  });

  it('edita nombre y área; al mover de área cierra sus sesiones', async () => {
    const admin = await crearUsuario('ADMIN', dep.id);
    const u = await crearUsuario('TECNICO', dep.id);
    const otra = await crearDependencia();
    const nu = await entrar(u.email);
    const na = await entrar(admin.email);
    const r = await na.patch(`/api/usuarios/${u.id}`).set(CSRF).send({ nombre: 'Nombre Nuevo', dependenciaId: otra.id });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ nombre: 'Nombre Nuevo', dependenciaId: otra.id });
    expect((await nu.get('/api/procedimientos')).status).toBe(401);
    expect((await na.patch(`/api/usuarios/${u.id}`).set(CSRF).send({ nombre: 'X Y', dependenciaId: 'no-existe' })).status).toBe(422);
  });

  it('cerrar sesiones saca a la persona sin cambiar su contraseña', async () => {
    const admin = await crearUsuario('ADMIN', dep.id);
    const u = await crearUsuario('TECNICO', dep.id);
    const nu = await entrar(u.email);
    const na = await entrar(admin.email);
    expect((await na.post(`/api/usuarios/${u.id}/cerrar-sesiones`).set(CSRF)).status).toBe(200);
    expect((await nu.get('/api/procedimientos')).status).toBe(401);
    await entrar(u.email); // la misma contraseña sigue sirviendo
  });

  it('resumen y áreas con conteos, solo para el ADMIN', async () => {
    const admin = await crearUsuario('ADMIN', dep.id);
    const tec = await crearUsuario('TECNICO', dep.id);
    const na = await entrar(admin.email);
    const r = await na.get('/api/admin/resumen');
    expect(r.status).toBe(200);
    expect(r.body.activos).toBeGreaterThanOrEqual(2);
    expect(r.body.porRol.ADMIN).toBeGreaterThanOrEqual(1);
    const deps = await na.get('/api/dependencias');
    expect(deps.body.find((d: { id: string }) => d.id === dep.id)).toMatchObject({ usuarios: expect.any(Number), usuariosActivos: expect.any(Number), procedimientos: expect.any(Number) });
    const ren = await na.patch(`/api/dependencias/${dep.id}`).set(CSRF).send({ nombre: `Renombrada ${unico('d')}` });
    expect(ren.status).toBe(200);
    const nt = await entrar(tec.email);
    expect((await nt.get('/api/admin/resumen')).status).toBe(403);
    expect((await nt.patch(`/api/dependencias/${dep.id}`).set(CSRF).send({ nombre: 'Hackeada' })).status).toBe(403);
  });

  it('el ADMIN sube la foto de un usuario; solo se aceptan imágenes reales y la ven los de su dependencia', async () => {
    const admin = await crearUsuario('ADMIN', dep.id);
    const u = await crearUsuario('TECNICO', dep.id);
    const compa = await crearUsuario('JURIDICO', dep.id);
    const ajeno = await crearUsuario('TECNICO', (await crearDependencia()).id);
    const na = await entrar(admin.email);
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40)]);
    const mala = await na.put(`/api/usuarios/${u.id}/foto`).set(CSRF).attach('foto', Buffer.from('no soy una imagen en absoluto'), 'x.png');
    expect(mala.status).toBe(422);
    const ok = await na.put(`/api/usuarios/${u.id}/foto`).set(CSRF).attach('foto', png, 'f.png');
    expect(ok.status).toBe(200);
    expect(ok.body.fotoV).toBeTruthy();
    expect((await (await entrar(u.email)).get('/api/auth/me')).body.usuario.fotoV).toBeTruthy();
    const ver = await (await entrar(compa.email)).get(`/api/usuarios/${u.id}/foto`);
    expect(ver.status).toBe(200);
    expect(ver.headers['content-type']).toContain('image/png');
    expect((await (await entrar(ajeno.email)).get(`/api/usuarios/${u.id}/foto`)).status).toBe(404);
    const nt = await entrar(u.email);
    expect((await nt.put(`/api/usuarios/${u.id}/foto`).set(CSRF).attach('foto', png, 'f.png')).status).toBe(403);
    expect((await na.delete(`/api/usuarios/${u.id}/foto`).set(CSRF)).body.fotoV).toBeNull();
  });

  it('el ADMIN no puede desactivarse ni cambiarse el rol a sí mismo', async () => {
    const admin = await crearUsuario('ADMIN', dep.id);
    const n = await entrar(admin.email);
    expect((await n.post(`/api/usuarios/${admin.id}/desactivar`).set(CSRF)).status).toBe(409);
    expect((await n.patch(`/api/usuarios/${admin.id}/rol`).set(CSRF).send({ rol: 'REQUIRENTE' })).status).toBe(409);
    expect((await prisma.usuario.findUniqueOrThrow({ where: { id: admin.id } })).activo).toBe(true);
  });

  it('nunca deja el sistema sin un ADMIN activo', async () => {
    const unicoAdmin = await crearUsuario('ADMIN', dep.id);
    const otros = await prisma.usuario.findMany({ where: { rol: 'ADMIN', activo: true, id: { not: unicoAdmin.id } }, select: { id: true } });
    await prisma.usuario.updateMany({ where: { id: { in: otros.map((o) => o.id) } }, data: { activo: false } });
    try {
      // Quien actúa no es ADMIN activo (p. ej. una carrera o un error): el candado igual protege.
      await expect(UsuarioAdminService.desactivar('actor-inexistente', unicoAdmin.id)).rejects.toMatchObject({ status: 409 });
      await expect(UsuarioAdminService.cambiarRol('actor-inexistente', unicoAdmin.id, 'REQUIRENTE')).rejects.toMatchObject({ status: 409 });
      expect((await prisma.usuario.findUniqueOrThrow({ where: { id: unicoAdmin.id } })).activo).toBe(true);
    } finally {
      await prisma.usuario.updateMany({ where: { id: { in: otros.map((o) => o.id) } }, data: { activo: true } });
    }
  });

  it('registra cambio de rol y desactivación/reactivación en la bitácora', async () => {
    const admin = await crearUsuario('ADMIN', dep.id);
    const u = await crearUsuario('REQUIRENTE', dep.id);
    const n = await entrar(admin.email);
    await n.patch(`/api/usuarios/${u.id}/rol`).set(CSRF).send({ rol: 'TECNICO' });
    await n.post(`/api/usuarios/${u.id}/desactivar`).set(CSRF);
    await n.post(`/api/usuarios/${u.id}/reactivar`).set(CSRF);
    const acciones = (await prisma.bitacora.findMany({ where: { entidadId: u.id } })).map((e) => e.accion);
    expect(acciones).toEqual(expect.arrayContaining(['ROL_CAMBIADO', 'USUARIO_DESACTIVADO', 'USUARIO_REACTIVADO']));
  });
});

describe('cambio obligatorio de contraseña', () => {
  it('con debeCambiarPassword no se accede a nada salvo cambiar la contraseña', async () => {
    const u = await crearUsuario('REQUIRENTE', dep.id, { debeCambiarPassword: true });
    const n = await entrar(u.email);

    for (const ruta of ['/api/procedimientos', '/api/bitacora', '/api/usuarios', '/api/dependencias']) {
      const r = await n.get(ruta);
      expect(r.status, ruta).toBe(403);
      expect(r.body.codigo, ruta).toBe('DEBE_CAMBIAR_PASSWORD');
    }
    expect((await n.post('/api/procedimientos').set(CSRF).send({ titulo: 'Intento' })).status).toBe(403);
    // sí puede ver quién es (para mostrar la pantalla de cambio)
    const me = await n.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.usuario.debeCambiarPassword).toBe(true);

    const nueva = 'Nueva-Clave-Segura-456';
    const corta = await n.post('/api/auth/cambiar-password').set(CSRF).send({ passwordActual: PASSWORD, passwordNueva: 'corta' });
    expect(corta.status).toBe(422);
    const mal = await n.post('/api/auth/cambiar-password').set(CSRF).send({ passwordActual: 'no-es-esta-clave', passwordNueva: nueva });
    expect(mal.status).toBe(422);
    const igual = await n.post('/api/auth/cambiar-password').set(CSRF).send({ passwordActual: PASSWORD, passwordNueva: PASSWORD });
    expect(igual.status).toBe(422);

    const ok = await n.post('/api/auth/cambiar-password').set(CSRF).send({ passwordActual: PASSWORD, passwordNueva: nueva });
    expect(ok.status).toBe(200);
    expect(ok.body.usuario.debeCambiarPassword).toBe(false);
    expect((await n.get('/api/procedimientos')).status).toBe(200);

    // la contraseña vieja ya no sirve; la nueva sí
    expect((await request(app).post('/api/auth/login').set(CSRF).send({ email: u.email, password: PASSWORD })).status).toBe(401);
    expect((await request(app).post('/api/auth/login').set(CSRF).send({ email: u.email, password: nueva })).status).toBe(200);
    const acciones = (await prisma.bitacora.findMany({ where: { usuarioId: u.id } })).map((e) => e.accion);
    expect(acciones).toContain('PASSWORD_CAMBIADA');
  });
});

describe('sesión', () => {
  it('sin cookies no hay acceso', async () => {
    expect((await navegador().get('/api/procedimientos')).status).toBe(401);
    expect((await navegador().get('/api/auth/me')).status).toBe(401);
  });

  it('/auth/me devuelve permisos y ningún secreto', async () => {
    const u = await crearUsuario('TECNICO', dep.id);
    const r = await (await entrar(u.email)).get('/api/auth/me');
    expect(r.body.permisos).toContain('evaluacion:gestionar');
    expect(r.body.permisos).not.toContain('usuarios:gestionar');
    expect(JSON.stringify(r.body)).not.toMatch(/argon2|passwordHash|tokenVersion|token/i);
  });
});
