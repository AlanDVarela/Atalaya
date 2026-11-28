import { beforeAll, describe, expect, it } from 'vitest';
import { PASOS_ANEXO } from '@licitaia/shared';
import { CSRF, crearDependencia, crearUsuario, entrar, type Navegador } from './helpers';

const base = {
  generales: { generales: { objeto: 'Adquisición de equipo de cómputo para oficinas', areaRequirente: 'Tecnologías', justificacion: 'Renovar el equipo obsoleto', tipoContratacion: 'BIENES', contrato: { tipo: 'CERRADO', adjudicacion: 'POR_PARTIDA', metodoEvaluacion: 'BINARIO' } } },
  partidas: { partidas: [{ descripcion: 'Laptop', cantidad: 38, unidad: 'pieza', montoMaximo: 950000, garantia: '3 años', especificaciones: [{ concepto: 'RAM', requisito: '16 GB', obligatorio: true }] }] },
  requisitos: { requisitos: [{ categoria: 'TECNICO', descripcion: 'RAM de 16 GB', obligatorio: true, criterioEvaluacion: 'Ficha técnica' }] },
  fechas: { fechas: { publicacion: '2026-11-20', aclaraciones: '2026-11-23', apertura: '2026-11-25', fallo: '2026-12-15' } },
};
const portada = (extra: Record<string, unknown> = {}, cal: Record<string, unknown> = {}) => ({
  portada: {
    numeroProcedimiento: 'LPL 999/2026', caracter: 'LOCAL', concurrenciaComite: 'SIN_CONCURRENCIA', dependenciaSolicitante: 'DIF Jalisco', proposicionesConjuntas: true,
    tipoPlazos: 'RECORTADOS', oficioPlazos: 'DG/SGA/3956/2026', tipoAnexo: 'Público', numeroAprovisionamiento: '43-036-2026', testigoSocial: false, visitaCampo: false, muestraFisica: false,
    fuenteRecursos: 'Recursos propios', ejercicio: 2026, plazoPreparacionDias: 6,
    contacto: { nombre: 'Ana Pérez', telefono: '3312345678', extension: '1234', correo: 'ana.perez@jalisco.gob.mx' },
    firmante: { nombre: 'Luis Gómez', cargo: 'Titular de la Dirección General' }, ...extra,
  },
  calendario: {
    fechaLimitePreguntas: '2026-11-22', horaLimitePreguntas: '14:00', medioPreguntas: 'Correo electrónico',
    junta: { registroDe: '12:20', registroA: '12:50', horaInicio: '13:00', lugar: 'Sala de juntas, piso 2' },
    apertura: { registroDe: '13:20', registroA: '13:50', horaInicio: '14:00', lugar: 'Sala de juntas, piso 2' },
    medioFallo: 'Publicación digital', ...cal,
  },
});

let n: Navegador;
const put = (pid: string, paso: string, body: object) => n.put(`/api/procedimientos/${pid}/cuestionario/${paso}`).set(CSRF).send(body);
async function nuevo(conPortada: object | null) {
  const pid = (await n.post('/api/procedimientos').set(CSRF).send({ titulo: 'Procedimiento para portada y calendario' })).body.id as string;
  for (const k of PASOS_ANEXO) expect((await put(pid, k, base[k])).status).toBe(200);
  if (conPortada) expect((await put(pid, 'portada', conPortada)).status).toBe(200);
  return pid;
}
const generar = (pid: string, tipo: string) => n.post(`/api/procedimientos/${pid}/documentos/${tipo}`).set(CSRF).send({});
const html = async (docId: string) => (await n.get(`/api/documentos/${docId}/preview`)).text;

beforeAll(async () => {
  n = await entrar((await crearUsuario('REQUIRENTE', (await crearDependencia()).id)).email);
});

describe('portada y calendario', () => {
  it('sin el paso de portada no se pueden generar, pero el anexo sí', async () => {
    const pid = await nuevo(null);
    const r = await generar(pid, 'portada');
    expect(r.status).toBe(422);
    expect(r.body.error).toMatch(/cinco pasos/);
    expect((await generar(pid, 'anexo_tecnico')).status).toBe(201);
  });

  it('genera la portada con los datos del formato estándar', async () => {
    const pid = await nuevo(portada());
    const r = await generar(pid, 'portada');
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    const h = await html(r.body.id);
    for (const t of ['PORTADA', 'LPL 999/2026', 'Sin concurrencia del Comité', 'DIF Jalisco', 'Tiempos recortados (oficio DG/SGA/3956/2026)', 'Cerrado', 'Por partida', 'Binario',
      '43-036-2026', 'No participa', 'Recursos propios · Ejercicio 2026', '6 días', 'Ana Pérez', 'ext. 1234', 'Luis Gómez']) expect(h, t).toContain(t);
    expect(h).toMatch(/Visita de campo<\/th>\s*<td>No aplica/);
    expect(h).toContain('BORRADOR');
  });

  it('genera el calendario con cada acto, horarios y la regla del fallo', async () => {
    const pid = await nuevo(portada());
    const r = await generar(pid, 'calendario');
    expect(r.status).toBe(201);
    const h = await html(r.body.id);
    for (const t of ['CALENDARIO', '20 de noviembre de 2026', '22 de noviembre de 2026, a las 14:00 horas', 'Correo electrónico', 'De 12:20 a 12:50 horas', '13:00 horas', 'De 13:20 a 13:50 horas', 'Sala de juntas, piso 2',
      '15 de diciembre de 2026', 'veinte días naturales', 'Publicación digital', 'entre la publicación y la apertura hay 5 días naturales']) expect(h, t).toContain(t);
    expect(h).toMatch(/Muestra física<\/th>\s*<td>No aplica/);
  });

  it('con visita de campo y muestra, el calendario lleva fecha y hora', async () => {
    const pid = await nuevo(portada({ visitaCampo: true, muestraFisica: true }, { visita: { fecha: '2026-11-21', hora: '10:00', lugar: 'Bodega central' }, muestra: { fecha: '2026-11-24', hora: '11:30', lugar: 'Almacén general' } }));
    const h = await html((await generar(pid, 'calendario')).body.id);
    expect(h).toContain('21 de noviembre de 2026, 10:00 horas · Bodega central');
    expect(h).toContain('24 de noviembre de 2026, 11:30 horas · Almacén general');
    const p = await html((await generar(pid, 'portada')).body.id);
    expect(p).toMatch(/Visita de campo<\/th>\s*<td>Sí/);
  });

  it('exige lo condicional: oficio con plazos recortados y datos de la visita', async () => {
    const pid = await nuevo(null);
    const sinOficio = await put(pid, 'portada', portada({ oficioPlazos: '' }));
    expect(sinOficio.status).toBe(422);
    expect(JSON.stringify(sinOficio.body.detalle)).toContain('portada.oficioPlazos');
    const sinVisita = await put(pid, 'portada', portada({ visitaCampo: true }));
    expect(sinVisita.status).toBe(422);
    expect(JSON.stringify(sinVisita.body.detalle)).toContain('calendario.visita');
    expect((await put(pid, 'portada', portada({}, { junta: { registroDe: '25:00', registroA: '12:50', horaInicio: '13:00', lugar: 'X' } }))).status).toBe(422);
  });

  it('las reglas avisan de horario, plazo declarado y fecha límite de preguntas', async () => {
    const pid = await nuevo(portada({ plazoPreparacionDias: 9 }, { fechaLimitePreguntas: '2026-11-24', junta: { registroDe: '12:20', registroA: '12:45', horaInicio: '13:00', lugar: 'Sala' } }));
    const ids = (await n.get(`/api/procedimientos/${pid}/alertas`)).body.map((a: { reglaId: string }) => a.reglaId);
    expect(ids).toEqual(expect.arrayContaining(['REQ-010', 'REQ-011', 'REQ-012']));
    const ok = await nuevo(portada());
    expect((await n.get(`/api/procedimientos/${ok}/alertas`)).body.map((a: { reglaId: string }) => a.reglaId)).not.toEqual(expect.arrayContaining(['REQ-010', 'REQ-011', 'REQ-012']));
  });

  it('se exportan a Word', async () => {
    const pid = await nuevo(portada());
    for (const t of ['portada', 'calendario']) {
      const d = await generar(pid, t);
      const r = await n.get(`/api/documentos/${d.body.id}/exportar?formato=docx`).buffer(true).parse((res, cb) => { const c: Buffer[] = []; res.on('data', (x: Buffer) => c.push(x)); res.on('end', () => cb(null, Buffer.concat(c))); });
      expect(r.status, t).toBe(200);
      expect((r.body as Buffer).subarray(0, 2).toString()).toBe('PK');
    }
  });
});
