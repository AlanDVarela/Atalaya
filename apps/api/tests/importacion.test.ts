import { beforeAll, describe, expect, it, vi } from 'vitest';
import { prisma } from '../src/config/prisma';
import { proveedorIA } from '../src/lib/ia';
import { extraerHeuristico, parsearPropuesta } from '../src/lib/ia/extraccion';
import { herramientasOcr } from '../src/lib/ocr/herramientas';
import { borrarDemo, sembrarDemo } from '../src/demo/sembrarDemo';
import { procesarSiguiente } from '../src/services/WorkerOcr';
import { CSRF, crearDependencia, crearUsuario, entrar } from './helpers';

const hayOcr = (await herramientasOcr()).ok;

const BASES = `
CONVOCATORIA · LPL 777/2026
Dependencia solicitante: DIF Jalisco
Número de procedimiento: LPL 777/2026
Publicación de la convocatoria: 20 de noviembre de 2026.
Recepción de preguntas: hasta el 23 de noviembre de 2026 a las 12:00 horas, por correo electrónico.
Junta aclaratoria: 24 de noviembre de 2026. Registro de 12:20 a 12:50 horas. Inicio 13:00 horas. Lugar: Sala 1.
Presentación y apertura: 25 de noviembre de 2026. Registro de 13:20 a 13:50 horas. Inicio 14:00 horas. Lugar: Sala 1.
Fallo: 15 de diciembre de 2026.
Tipo de contrato: Cerrado. Adjudicación: Por partida.
Objeto: Adquisición de equipo de cómputo para el DIF.
Justificación: Renovar el equipo obsoleto.
Partida 1: Laptop — 38 piezas
Garantía: Tres años en sitio.
• Memoria RAM: 16 GB
• Almacenamiento: SSD de 512 GB
Partida 2: Monitor — 15 piezas
Garantía: Un año.
- Resolución: Full HD
Obligaciones de los participantes:
- Presentar fichas técnicas.
`;

describe('extracción (sin red)', () => {
  it('lee fechas, partidas, especificaciones, garantía y portada del texto', () => {
    const d = extraerHeuristico(BASES);
    expect(d.fechas).toEqual({ publicacion: '2026-11-20', aclaraciones: '2026-11-24', apertura: '2026-11-25', fallo: '2026-12-15' });
    expect(d.partidas).toHaveLength(2);
    expect(d.partidas![0]).toMatchObject({ descripcion: 'Laptop', cantidad: 38, unidad: 'pieza', garantia: 'Tres años en sitio.' });
    expect(d.partidas![0]!.especificaciones).toEqual([{ concepto: 'Memoria RAM', requisito: '16 GB' }, { concepto: 'Almacenamiento', requisito: 'SSD de 512 GB' }]);
    expect(d.partidas![1]!.especificaciones).toEqual([{ concepto: 'Resolución', requisito: 'Full HD' }]);
    expect(d.obligaciones).toEqual(['Presentar fichas técnicas.']);
    expect(d.generales).toMatchObject({ tipoContratacion: 'BIENES', contrato: { tipo: 'CERRADO', adjudicacion: 'POR_PARTIDA' } });
    expect(d.portada).toMatchObject({ numeroProcedimiento: 'LPL 777/2026', dependenciaSolicitante: 'DIF Jalisco' });
    expect(d.calendario).toMatchObject({ fechaLimitePreguntas: '2026-11-23', horaLimitePreguntas: '12:00', junta: { horaInicio: '13:00', lugar: 'Sala 1' } });
  });
  it('no inventa: sin datos devuelve una propuesta vacía', () => {
    const d = extraerHeuristico('Texto sin ningún dato relevante.');
    expect(d.partidas ?? []).toHaveLength(0);
    expect(d.fechas).toBeUndefined();
  });
  it('una respuesta que no es JSON válido se rechaza', () => {
    expect(() => parsearPropuesta('lo siento, no puedo')).toThrow();
    expect(() => parsearPropuesta('{"generales":{"tipoContratacion":"OTRO"}}')).toThrow(/forma esperada/);
    expect(parsearPropuesta('```json\n{"fechas":{"publicacion":"2026-11-20"}}\n```').fechas?.publicacion).toBe('2026-11-20');
  });
});

describe('importar a la captura (IA_MODO=mock)', () => {
  async function escenario() {
    const dep = await crearDependencia();
    const u = await crearUsuario('REQUIRENTE', dep.id);
    const n = await entrar(u.email);
    const pid = (await n.post('/api/procedimientos').set(CSRF).send({ titulo: 'Procedimiento para importar datos' })).body.id as string;
    const a = await prisma.archivoProcedimiento.create({
      data: { procedimientoId: pid, dependenciaId: dep.id, nombre: 'bases.pdf', tamano: 5, storageKey: 'x', sha256: `h-${pid}`, estado: 'LISTO', totalPaginas: 1, subidoPorId: u.id,
        paginas: { create: [{ pagina: 1, texto: BASES, origen: 'NATIVO' }] } },
    });
    return { dep, n, pid, a, u };
  }

  it('propone los datos, los deja aparte y se pueden descartar; nada queda como dato definitivo', async () => {
    const { n, pid, a } = await escenario();
    const r = await n.post(`/api/procedimientos/${pid}/importacion`).set(CSRF).send({ archivoId: a.id });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body.datos.partidas).toHaveLength(2);

    const det = (await n.get(`/api/procedimientos/${pid}`)).body;
    expect(det.datos._importado.archivoNombre).toBe('bases.pdf');
    expect(det.pasosCompletos).toEqual([]); // la propuesta no marca ningún paso como completo
    expect(det.datos.partidas).toBeUndefined();

    expect((await n.delete(`/api/procedimientos/${pid}/importacion`).set(CSRF)).status).toBe(204);
    expect((await n.get(`/api/procedimientos/${pid}`)).body.datos._importado).toBeUndefined();
  });

  it('cuesta algo (función «extraccion») y queda en la bitácora sin el contenido', async () => {
    const { n, pid, a, u } = await escenario();
    await n.post(`/api/procedimientos/${pid}/importacion`).set(CSRF).send({ archivoId: a.id });
    const uso = await prisma.usoIA.findMany({ where: { usuarioId: u.id, funcion: 'extraccion' } });
    expect(uso).toHaveLength(1);
    expect(uso[0]!.estado).toBe('OK');
    const ev = await prisma.bitacora.findMany({ where: { usuarioId: u.id, accion: 'IA_EXTRACCION' } });
    expect(ev).toHaveLength(1);
    expect(JSON.stringify(ev)).not.toContain('Laptop');
  });

  it('solo el área requirente importa; otra dependencia no ve el procedimiento', async () => {
    const { dep, pid, a } = await escenario();
    const tec = await entrar((await crearUsuario('TECNICO', dep.id)).email);
    expect((await tec.post(`/api/procedimientos/${pid}/importacion`).set(CSRF).send({ archivoId: a.id })).status).toBe(403);
    const otro = await entrar((await crearUsuario('REQUIRENTE', (await crearDependencia()).id)).email);
    expect((await otro.post(`/api/procedimientos/${pid}/importacion`).set(CSRF).send({ archivoId: a.id })).status).toBe(404);
  });

  it('si la IA devuelve algo ilegible, avisa y no guarda nada', async () => {
    const { n, pid, a } = await escenario();
    vi.spyOn(proveedorIA(), 'responder').mockResolvedValue({ texto: 'no puedo', modelo: 'm', detenidoPor: 'fin', uso: { inputTokens: 10, outputTokens: 5, cacheWriteTokens: 0, cacheReadTokens: 0 } });
    const r = await n.post(`/api/procedimientos/${pid}/importacion`).set(CSRF).send({ archivoId: a.id });
    expect(r.status).toBe(422);
    expect(r.body.codigo).toBe('EXTRACCION_INVALIDA');
    expect((await n.get(`/api/procedimientos/${pid}`)).body.datos._importado).toBeUndefined();
    vi.restoreAllMocks();
  });
});

describe('datos de demostración', () => {
  beforeAll(async () => {
    let dep = await prisma.dependencia.findFirst({ where: { nombre: 'Dependencia Demo' } });
    dep ??= await prisma.dependencia.create({ data: { nombre: 'Dependencia Demo' } });
    if (!(await prisma.usuario.findFirst({ where: { dependenciaId: dep.id, rol: 'REQUIRENTE' } }))) await crearUsuario('REQUIRENTE', dep.id);
  });

  it('crea seis procedimientos en distintas etapas, con documentos y licitantes, y se puede reiniciar', async () => {
    await borrarDemo();
    expect(await sembrarDemo()).toBe(6);
    expect(await sembrarDemo()).toBe(0); // idempotente
    const dep = (await prisma.dependencia.findFirstOrThrow({ where: { nombre: 'Dependencia Demo' } }));
    const procs = await prisma.procedimiento.findMany({ where: { dependenciaId: dep.id }, include: { documentos: true, licitantes: true, archivos: true }, orderBy: { folio: 'asc' } });
    expect(procs.map((p) => p.titulo.split(' ')[0])).toHaveLength(6);
    expect(procs[0]!.documentos.map((d) => `${d.tipo}:${d.estado}`).sort()).toEqual(['ANEXO_TECNICO:EN_REVISION_TECNICA', 'CALENDARIO:BORRADOR', 'PORTADA:BORRADOR']);
    expect(procs[0]!.licitantes).toHaveLength(2);
    expect(procs[1]!.documentos).toHaveLength(0);
    expect(Object.keys(procs[2]!.datos as object)).not.toContain('portada'); // falta solo el paso 5
    expect(procs[4]!.archivos).toHaveLength(1);
    expect(await borrarDemo()).toBe(6);
  });

  it.skipIf(!hayOcr)('los PDF de ejemplo se leen (con OCR en la página escaneada) y se pueden importar', async () => {
    await borrarDemo();
    await sembrarDemo();
    while (await procesarSiguiente());
    const dep = await prisma.dependencia.findFirstOrThrow({ where: { nombre: 'Dependencia Demo' } });
    const archivos = await prisma.archivoProcedimiento.findMany({ where: { dependenciaId: dep.id }, include: { paginas: true } });
    expect(archivos.every((a) => a.estado === 'LISTO')).toBe(true);
    expect(archivos.some((a) => a.paginas.some((p) => p.origen === 'OCR'))).toBe(true);

    const u = await prisma.usuario.findFirstOrThrow({ where: { dependenciaId: dep.id, rol: 'REQUIRENTE' } });
    const n = await entrar(u.email).catch(() => null); // el usuario demo de otras pruebas puede no tener la clave de pruebas
    if (!n) return;
    const p5 = await prisma.procedimiento.findFirstOrThrow({ where: { dependenciaId: dep.id, folio: { startsWith: 'LPL-005' } }, include: { archivos: true } });
    const r = await n.post(`/api/procedimientos/${p5.id}/importacion`).set(CSRF).send({ archivoId: p5.archivos[0]!.id });
    expect(r.status).toBe(200);
    expect(r.body.datos.partidas.map((p: { descripcion: string }) => p.descripcion)).toEqual(['Laptop de oficina', 'Monitor de 24 pulgadas']); // la 2.ª viene de la página escaneada
    await borrarDemo();
  }, 120_000);
});

describe('captura con IA (entrevista)', () => {
  it('guarda una propuesta (no datos definitivos), pregunta por lo que falta y respeta permisos y aislamiento', async () => {
    const dep = await crearDependencia();
    const req = await crearUsuario('REQUIRENTE', dep.id);
    const tec = await crearUsuario('TECNICO', dep.id);
    const ajeno = await crearUsuario('REQUIRENTE', (await crearDependencia()).id);
    const n = await entrar(req.email);
    const id = (await n.post('/api/procedimientos').set(CSRF).send({ titulo: 'Compra de laptops' })).body.id as string;

    expect((await n.post(`/api/procedimientos/${id}/ia/entrevista`).set(CSRF).send({ mensaje: '' })).status).toBe(422);
    const r = await n.post(`/api/procedimientos/${id}/ia/entrevista`).set(CSRF).send({ mensaje: 'Necesito 20 laptops con 16 GB de RAM' });
    expect(r.status).toBe(200);
    expect(r.body.completo).toBe(false);
    expect(r.body.mensaje.contenido).toContain('¿'); // hace una pregunta
    expect(r.body.checklist.some((i: { hecho: boolean }) => !i.hecho)).toBe(true);

    const p = await prisma.procedimiento.findUniqueOrThrow({ where: { id } });
    const datos = p.datos as Record<string, unknown>;
    expect(datos._importado).toMatchObject({ archivoNombre: 'tu conversación con la IA' });
    expect(datos.generales).toBeUndefined(); // nada se guardó como dato definitivo
    const ev = await prisma.bitacora.findMany({ where: { entidadId: id, accion: 'IA_ENTREVISTA' } });
    expect(ev).toHaveLength(1);
    expect(JSON.stringify(ev)).not.toContain('laptops');

    const est = await n.get(`/api/procedimientos/${id}/ia/entrevista`);
    expect(est.body.mensajes).toHaveLength(2);
    expect((await n.delete(`/api/procedimientos/${id}/ia/entrevista`).set(CSRF)).status).toBe(204);
    expect((await n.get(`/api/procedimientos/${id}/ia/entrevista`)).body.mensajes).toHaveLength(0);

    const nt = await entrar(tec.email);
    expect((await nt.post(`/api/procedimientos/${id}/ia/entrevista`).set(CSRF).send({ mensaje: 'hola, necesito algo' })).status).toBe(403);
    const na = await entrar(ajeno.email);
    expect((await na.post(`/api/procedimientos/${id}/ia/entrevista`).set(CSRF).send({ mensaje: 'hola, necesito algo' })).status).toBe(404);
  });
});
