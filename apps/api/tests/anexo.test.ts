import { beforeAll, describe, expect, it } from 'vitest';
import { PASOS_ANEXO as PASOS } from '@licitaia/shared';
import { prisma } from '../src/config/prisma';
import { CSRF, crearDependencia, crearUsuario, entrar, type Navegador } from './helpers';

const fechas = { fechas: { publicacion: '2026-11-20', aclaraciones: '2026-11-23', apertura: '2026-11-25', fallo: '2026-12-15' } };
const bienes = {
  generales: { generales: {
    objeto: 'Adquisición de equipo de cómputo para oficinas', areaRequirente: 'Tecnologías de la Información', justificacion: 'Renovación del equipo obsoleto',
    tipoContratacion: 'BIENES', contrato: { tipo: 'CERRADO', adjudicacion: 'POR_PARTIDA', metodoEvaluacion: 'BINARIO' },
  } },
  partidas: { partidas: [
    { descripcion: 'Laptop de oficina', cantidad: 38, unidad: 'pieza', montoMaximo: 950000, garantia: 'Tres años en sitio',
      especificaciones: [{ concepto: 'Memoria RAM', requisito: '16 GB DDR4', obligatorio: true }, { concepto: 'Almacenamiento', requisito: 'SSD de 512 GB', obligatorio: true }] },
    { descripcion: 'Monitor', cantidad: 15, unidad: 'pieza', montoMaximo: 120000, garantia: 'Un año', especificaciones: [{ concepto: 'Tamaño', requisito: '24 pulgadas', obligatorio: false }] },
  ] },
  requisitos: { requisitos: [{ categoria: 'TECNICO', descripcion: 'Memoria RAM de 16 GB', obligatorio: true, criterioEvaluacion: 'Ficha técnica' }], obligaciones: ['Presentar fichas técnicas de cada partida.'], experiencia: [] },
  fechas,
};
const servicios = {
  generales: { generales: {
    objeto: 'Servicio de contención socioemocional para personal', areaRequirente: 'Recursos Humanos', justificacion: 'Atender la carga emocional del personal operativo',
    tipoContratacion: 'SERVICIOS', contrato: { tipo: 'CERRADO', adjudicacion: 'UN_SOLO_PROVEEDOR', metodoEvaluacion: 'BINARIO' },
    servicio: { objetivo: 'Brindar contención socioemocional al personal operativo', modulos: [{ nombre: 'Sesiones individuales', descripcion: 'Sesiones de 50 minutos con psicólogo certificado' }],
      formaEntrega: 'Mensual, con informe de resultados', lugarEntrega: 'Instalaciones de la dependencia', fechaFin: '2026-12-31' },
  } },
  partidas: { partidas: [{ descripcion: 'Servicio de contención socioemocional', cantidad: 1, unidad: 'servicio', montoMaximo: 400000 }] },
  requisitos: { requisitos: [{ categoria: 'TECNICO', descripcion: 'Personal certificado', obligatorio: true, criterioEvaluacion: 'Cédulas' }],
    obligaciones: [], experiencia: [{ requisito: 'Dos años de experiencia en servicios similares', documentos: 'Contratos o facturas', justificacion: 'Acreditar experiencia previa' }] },
  fechas,
};

let n: Navegador;
async function capturar(datos: typeof bienes | typeof servicios) {
  const pid = (await n.post('/api/procedimientos').set(CSRF).send({ titulo: 'Procedimiento de prueba del Anexo 1' })).body.id as string;
  for (const paso of PASOS) {
    const r = await n.put(`/api/procedimientos/${pid}/cuestionario/${paso}`).set(CSRF).send(datos[paso]);
    expect(r.status, `${paso}: ${JSON.stringify(r.body)}`).toBe(200);
  }
  const doc = await n.post(`/api/procedimientos/${pid}/documentos/ANEXO_TECNICO`).set(CSRF).send({});
  expect(doc.status, JSON.stringify(doc.body)).toBe(201);
  return { pid, docId: doc.body.id as string };
}

beforeAll(async () => {
  const dep = await crearDependencia();
  n = await entrar((await crearUsuario('REQUIRENTE', dep.id)).email);
});

describe('Anexo 1 en el formato estándar', () => {
  it('bienes: partidas con especificaciones y garantía, obligaciones, contrato y método', async () => {
    const { docId } = await capturar(bienes);
    const html = (await n.get(`/api/documentos/${docId}/preview`)).text;
    expect(html).toContain('ANEXO 1 · ANEXO TÉCNICO');
    expect(html).toContain('Partida 1 · Laptop de oficina');
    expect(html).toContain('Partida 2 · Monitor');
    expect(html).toContain('16 GB DDR4');
    expect(html).toContain('Tres años en sitio'); // garantía por partida
    expect(html).toContain('38 (treinta y ocho) pieza');
    expect(html).toContain('Obligaciones de los participantes');
    expect(html).toContain('Presentar fichas técnicas de cada partida.');
    expect(html).toMatch(/Tipo de contrato<\/th>\s*<td>Cerrado/);
    expect(html).toMatch(/Adjudicación<\/th>\s*<td>Por partida/);
    expect(html).toContain('Binario');
    expect(html).toContain('BORRADOR');
    expect(html).not.toContain('Memorándum');
  });

  it('servicios: memorándum, módulos, tabla de experiencia, especificaciones del contrato', async () => {
    const { docId } = await capturar(servicios);
    const html = (await n.get(`/api/documentos/${docId}/preview`)).text;
    expect(html).toContain('Memorándum');
    expect(html).toContain('Sesiones individuales');
    expect(html).toContain('Dos años de experiencia en servicios similares');
    expect(html).toContain('Contratos o facturas'); // documentos que lo acreditan
    expect(html).toContain('31 de diciembre de 2026'); // fecha final
    expect(html).toContain('Mensual, con informe de resultados');
    expect(html).toContain('A un solo proveedor');
    expect(html).not.toContain('Obligaciones de los participantes');
  });

  it('se exporta a Word (.docx)', async () => {
    const { docId } = await capturar(bienes);
    const r = await n.get(`/api/documentos/${docId}/exportar?formato=docx`).buffer(true).parse((res, cb) => { const c: Buffer[] = []; res.on('data', (d: Buffer) => c.push(d)); res.on('end', () => cb(null, Buffer.concat(c))); });
    expect(r.status).toBe(200);
    expect((r.body as Buffer).subarray(0, 2).toString()).toBe('PK'); // un .docx es un zip
  });

  it('los procedimientos capturados con el formato anterior siguen generando el anexo', async () => {
    const viejo = { ...bienes, partidas: { partidas: [{ descripcion: 'Laptop', cantidad: 10, unidad: 'pieza', montoMaximo: 250000 }] } };
    const pid = (await n.post('/api/procedimientos').set(CSRF).send({ titulo: 'Procedimiento anterior al formato' })).body.id as string;
    const u = await prisma.procedimiento.findUniqueOrThrow({ where: { id: pid } });
    await prisma.procedimiento.update({ where: { id: u.id }, data: { datos: { generales: { objeto: 'Compra de equipo de cómputo antiguo', areaRequirente: 'TI', justificacion: 'Renovación' }, partidas: viejo.partidas.partidas, requisitos: viejo.requisitos.requisitos, fechas: fechas.fechas } } });
    const doc = await n.post(`/api/procedimientos/${pid}/documentos/ANEXO_TECNICO`).set(CSRF).send({});
    expect(doc.status).toBe(201);
    expect((await n.get(`/api/documentos/${doc.body.id}/preview`)).text).toContain('Sin tabla de especificaciones');
  });

  it('las reglas nuevas avisan de partidas sin especificaciones ni garantía', async () => {
    const pid = (await n.post('/api/procedimientos').set(CSRF).send({ titulo: 'Procedimiento sin especificaciones' })).body.id as string;
    const sinSpec = { ...bienes, partidas: { partidas: [{ descripcion: 'Laptop', cantidad: 10, unidad: 'pieza', montoMaximo: 250000 }] } };
    for (const paso of PASOS) await n.put(`/api/procedimientos/${pid}/cuestionario/${paso}`).set(CSRF).send(sinSpec[paso]);
    const ids = (await n.get(`/api/procedimientos/${pid}/alertas`)).body.map((a: { reglaId: string }) => a.reglaId);
    expect(ids).toEqual(expect.arrayContaining(['REQ-007', 'REQ-008']));
  });

  it('servicios sin los datos del memorándum no se pueden guardar', async () => {
    const pid = (await n.post('/api/procedimientos').set(CSRF).send({ titulo: 'Servicio sin memorándum completo' })).body.id as string;
    const mal = { generales: { ...servicios.generales.generales, servicio: { objetivo: '', modulos: [], formaEntrega: '', lugarEntrega: '', fechaFin: '' } } };
    const r = await n.put(`/api/procedimientos/${pid}/cuestionario/generales`).set(CSRF).send(mal);
    expect(r.status).toBe(422);
    expect(JSON.stringify(r.body.detalle)).toContain('generales.servicio.objetivo');
  });
});
