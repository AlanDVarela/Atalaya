import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PLANTILLAS_ESPECIFICACIONES, OBLIGACIONES_SUGERIDAS } from '@licitaia/shared';
import { prisma } from '../config/prisma';
import { DocumentoModel } from '../models/DocumentoModel';
import { ProcedimientoModel } from '../models/ProcedimientoModel';
import { ArchivoService } from '../services/ArchivoService';
import { BitacoraService } from '../services/BitacoraService';
import { DocumentoService } from '../services/DocumentoService';
import type { AuthUser } from '../types';

const EJEMPLOS = join(import.meta.dirname, '../../prisma/seed-data/ejemplos');
const PDF_COMPUTO = 'Bases-LPL-101-2026-equipo-de-computo.pdf';
const PDF_SERVICIO = 'Bases-LPL-102-2026-servicio-capacitacion.pdf';

/** Rellena una plantilla de especificaciones con valores (en el orden de sus filas). */
const specs = (id: string, valores: string[]) =>
  PLANTILLAS_ESPECIFICACIONES.find((t) => t.id === id)!.filas.map((f, i) => ({ ...f, requisito: valores[i] ?? '' })).filter((f) => f.requisito);

const requisitosDe = (partidas: { descripcion: string; especificaciones: { concepto: string; requisito: string; obligatorio: boolean }[] }[]) => [
  ...partidas.flatMap((p, i) =>
    p.especificaciones.filter((e) => e.obligatorio).map((e) => ({
      categoria: 'TECNICO' as const, descripcion: `Partida ${i + 1} · ${e.concepto}: ${e.requisito}`, obligatorio: true, criterioEvaluacion: 'Ficha técnica del fabricante',
    })),
  ),
  { categoria: 'ADMINISTRATIVO' as const, descripcion: 'Opinión de cumplimiento de obligaciones fiscales vigente', obligatorio: true, criterioEvaluacion: 'Documento vigente a la fecha de apertura' },
  { categoria: 'LEGAL' as const, descripcion: 'Manifiesto de no conflicto de interés firmado por el representante legal', obligatorio: true, criterioEvaluacion: 'Formato firmado incluido en la proposición' },
];

const contacto = { nombre: 'Mariana Ríos', telefono: '3312345678', extension: '210', correo: 'mariana.rios@ejemplo.gob.mx' };
const firmante = { nombre: 'Lic. Roberto Salas', cargo: 'Director General de Administración' };
const acto = (registroDe: string, registroA: string, horaInicio: string) => ({ registroDe, registroA, horaInicio, lugar: 'Sala de juntas, piso 2' });

// ───────── Los seis procedimientos de demostración ─────────
const laptops = { descripcion: 'Laptop de oficina', cantidad: 38, unidad: 'pieza', montoMaximo: 950000, garantia: 'Tres años en sitio, con carta del fabricante',
  especificaciones: specs('computo', ['Intel Core i5 de 12.ª generación o superior', '16 GB DDR4', 'SSD de 512 GB', '14 pulgadas Full HD', 'Integrados', 'USB-C, HDMI y Wi-Fi 6', 'Windows 11 Pro', 'Mouse inalámbrico y funda']) };
const monitores = { descripcion: 'Monitor de 24 pulgadas', cantidad: 15, unidad: 'pieza', montoMaximo: 120000, garantia: 'Un año con el proveedor',
  especificaciones: [{ concepto: 'Resolución', requisito: 'Full HD 1920 x 1080', obligatorio: true }, { concepto: 'Conexiones', requisito: 'HDMI y DisplayPort', obligatorio: true }, { concepto: 'Soporte', requisito: 'Ajustable en altura', obligatorio: false }] };
const camionetas = { descripcion: 'Camioneta pick-up doble cabina', cantidad: 6, unidad: 'pieza', montoMaximo: 2400000, garantia: 'Tres años o 100,000 km, lo que ocurra primero',
  especificaciones: specs('vehiculos', ['Diésel 2.8 L, 180 hp', 'Automática de 6 velocidades', 'Capacidad de carga de 1,000 kg', 'Seis bolsas de aire y frenos ABS', 'Aire acondicionado y cámara de reversa', 'Entrega en 45 días naturales en el almacén general']) };

const DEMO = [
  {
    titulo: 'Adquisición de equipo de cómputo para áreas administrativas', pdf: PDF_COMPUTO, etapa: 'revision-tecnica' as const,
    datos: {
      generales: { objeto: 'Adquisición de laptops y monitores para las áreas administrativas', areaRequirente: 'Dirección de Tecnologías de la Información', justificacion: 'Reemplazar equipo con más de cinco años de uso que ya no recibe soporte del fabricante', tipoContratacion: 'BIENES', contrato: { tipo: 'CERRADO', adjudicacion: 'POR_PARTIDA', metodoEvaluacion: 'BINARIO' } },
      partidas: [laptops, monitores],
      requisitos: requisitosDe([laptops, monitores]),
      obligaciones: OBLIGACIONES_SUGERIDAS,
      experiencia: [],
      fechas: { publicacion: '2026-12-07', aclaraciones: '2026-12-10', apertura: '2026-12-14', fallo: '2027-01-04' },
      portada: { numeroProcedimiento: 'LPL 001/2026', caracter: 'LOCAL', concurrenciaComite: 'SIN_CONCURRENCIA', dependenciaSolicitante: 'Dependencia Demo', proposicionesConjuntas: false, tipoPlazos: 'NORMALES', oficioPlazos: '', tipoAnexo: 'Público', numeroAprovisionamiento: '43-001-2026', testigoSocial: false, visitaCampo: false, muestraFisica: false, fuenteRecursos: 'Recursos propios', ejercicio: 2026, plazoPreparacionDias: 7, contacto, firmante },
      calendario: { fechaLimitePreguntas: '2026-12-09', horaLimitePreguntas: '14:00', medioPreguntas: 'Correo electrónico', junta: acto('12:20', '12:50', '13:00'), apertura: acto('13:20', '13:50', '14:00'), medioFallo: 'Publicación digital' },
    },
  },
  {
    titulo: 'Servicio de capacitación en atención ciudadana', pdf: PDF_SERVICIO, etapa: 'capturado' as const,
    datos: {
      generales: {
        objeto: 'Servicio de capacitación en atención ciudadana para 120 personas del personal operativo', areaRequirente: 'Dirección de Atención Ciudadana', justificacion: 'Reducir quejas y tiempos de atención en las ventanillas', tipoContratacion: 'SERVICIOS',
        contrato: { tipo: 'CERRADO', adjudicacion: 'UN_SOLO_PROVEEDOR', metodoEvaluacion: 'BINARIO' },
        servicio: { objetivo: 'Fortalecer las habilidades de atención al público del personal operativo de ventanilla', modulos: [
          { nombre: 'Trato amable y comunicación', descripcion: '3 sesiones de 4 horas' }, { nombre: 'Manejo de quejas', descripcion: '2 sesiones de 4 horas' }, { nombre: 'Evaluación final', descripcion: '1 sesión de 2 horas' }],
          formaEntrega: 'Por sesiones, con lista de asistencia', lugarEntrega: 'Auditorio de la Secretaría', fechaFin: '2027-04-30' },
      },
      partidas: [{ descripcion: 'Servicio de capacitación en atención ciudadana', cantidad: 1, unidad: 'servicio', montoMaximo: 380000, garantia: '', especificaciones: [] }],
      requisitos: [
        { categoria: 'TECNICO', descripcion: 'Instructores con licenciatura y certificación vigente', obligatorio: true, criterioEvaluacion: 'Títulos y certificados' },
        { categoria: 'ADMINISTRATIVO', descripcion: 'Opinión de cumplimiento de obligaciones fiscales vigente', obligatorio: true, criterioEvaluacion: 'Documento vigente a la fecha de apertura' },
      ],
      obligaciones: [],
      experiencia: [
        { requisito: 'Dos años de experiencia en capacitación a personal de gobierno', documentos: 'Contratos o constancias de servicios similares', justificacion: 'Asegurar que el licitante conoce el contexto de la atención pública' },
        { requisito: 'Instructores con licenciatura y certificación vigente', documentos: 'Títulos y certificados de los instructores', justificacion: 'Garantizar la calidad de la capacitación' },
      ],
      fechas: { publicacion: '2026-12-14', aclaraciones: '2026-12-17', apertura: '2026-12-21', fallo: '2027-01-11' },
      portada: { numeroProcedimiento: 'LPL 002/2026', caracter: 'LOCAL', concurrenciaComite: 'SIN_CONCURRENCIA', dependenciaSolicitante: 'Dependencia Demo', proposicionesConjuntas: false, tipoPlazos: 'RECORTADOS', oficioPlazos: 'DG/SGA/0412/2026', tipoAnexo: 'Público', numeroAprovisionamiento: '43-002-2026', testigoSocial: false, visitaCampo: false, muestraFisica: false, fuenteRecursos: 'Recursos propios', ejercicio: 2026, plazoPreparacionDias: 7, contacto: { nombre: 'Andrés Lugo', telefono: '3387654321', extension: '', correo: 'andres.lugo@ejemplo.gob.mx' }, firmante },
      calendario: { fechaLimitePreguntas: '2026-12-16', horaLimitePreguntas: '15:00', medioPreguntas: 'Correo electrónico', junta: acto('10:20', '10:50', '11:00'), apertura: acto('10:20', '10:50', '11:00'), medioFallo: 'Publicación digital' },
    },
  },
  {
    titulo: 'Adquisición de vehículos utilitarios', pdf: null, etapa: 'falta-portada' as const,
    datos: {
      generales: { objeto: 'Adquisición de camionetas pick-up para el traslado de materiales a las regiones', areaRequirente: 'Dirección de Servicios Generales', justificacion: 'Sustituir unidades con más de diez años de servicio que tienen costos de mantenimiento elevados', tipoContratacion: 'BIENES', contrato: { tipo: 'CERRADO', adjudicacion: 'UN_SOLO_PROVEEDOR', metodoEvaluacion: 'BINARIO' } },
      partidas: [camionetas], requisitos: requisitosDe([camionetas]), obligaciones: OBLIGACIONES_SUGERIDAS, experiencia: [],
      fechas: { publicacion: '2026-12-15', aclaraciones: '2026-12-18', apertura: '2026-12-22', fallo: '2027-01-12' },
    },
  },
  {
    titulo: 'Adquisición de mobiliario de oficina', pdf: null, etapa: 'a-medias' as const,
    datos: { generales: { objeto: 'Adquisición de escritorios y sillas ergonómicas para el nuevo edificio administrativo', areaRequirente: 'Dirección de Recursos Materiales', justificacion: 'Equipar las 80 estaciones de trabajo del nuevo edificio', tipoContratacion: 'BIENES', contrato: { tipo: 'CERRADO', adjudicacion: 'POR_PARTIDA', metodoEvaluacion: 'BINARIO' } } },
  },
  { titulo: 'Adquisición de papelería y consumibles (para importar desde PDF)', pdf: PDF_COMPUTO, etapa: 'vacio' as const, datos: null },
  { titulo: 'Servicio de capacitación (para importar desde PDF)', pdf: PDF_SERVICIO, etapa: 'vacio' as const, datos: null },
];

async function usuarioRequirente(dependenciaId: string): Promise<AuthUser> {
  const u = await prisma.usuario.findFirst({ where: { dependenciaId, rol: 'REQUIRENTE', activo: true }, include: { dependencia: true } });
  if (!u) throw new Error('No hay un usuario REQUIRENTE en la dependencia de demostración (¿SEED_DEMO=true?)');
  return { id: u.id, dependenciaId, dependenciaNombre: u.dependencia.nombre, rol: u.rol, nombre: u.nombre, email: u.email, debeCambiarPassword: false };
}

async function dependenciaDemo() {
  const d = await prisma.dependencia.findFirst({ where: { nombre: 'Dependencia Demo' } });
  if (!d) throw new Error('No existe la «Dependencia Demo»');
  return d;
}

/** Borra los procedimientos de la dependencia de demostración y todo lo que cuelga de ellos. La bitácora no se toca (es de solo adición). */
export async function borrarDemo() {
  const dep = await dependenciaDemo();
  const ids = (await prisma.procedimiento.findMany({ where: { dependenciaId: dep.id }, select: { id: true } })).map((p) => p.id);
  const docs = { documento: { procedimientoId: { in: ids } } };
  await prisma.$transaction([
    prisma.evaluacion.deleteMany({ where: { procedimientoId: { in: ids } } }),
    prisma.propuesta.deleteMany({ where: { licitante: { procedimientoId: { in: ids } } } }),
    prisma.licitante.deleteMany({ where: { procedimientoId: { in: ids } } }),
    prisma.documentoVersion.deleteMany({ where: docs }),
    prisma.documento.deleteMany({ where: { procedimientoId: { in: ids } } }),
    prisma.mensajeIA.deleteMany({ where: { procedimientoId: { in: ids } } }),
    prisma.archivoProcedimiento.deleteMany({ where: { procedimientoId: { in: ids } } }),
    prisma.respuestaCache.deleteMany({ where: { dependenciaId: dep.id } }),
    prisma.procedimiento.deleteMany({ where: { id: { in: ids } } }),
  ]);
  return ids.length;
}

/** Crea los procedimientos de demostración si la dependencia aún no tiene ninguno. Devuelve cuántos creó. */
export async function sembrarDemo(): Promise<number> {
  const dep = await dependenciaDemo();
  if ((await prisma.procedimiento.count({ where: { dependenciaId: dep.id } })) > 0) return 0;
  const user = await usuarioRequirente(dep.id);

  for (const d of DEMO) {
    const p = await ProcedimientoModel.create(dep.id, user.id, d.titulo, 'LICITACION_PUBLICA_BIENES_SERVICIOS');
    if (d.datos) await ProcedimientoModel.updateDatos(p.id, d.datos as object);
    if (d.pdf) await ArchivoService.subir(user, p.id, { buffer: readFileSync(join(EJEMPLOS, d.pdf)), originalname: d.pdf });

    if (d.etapa === 'revision-tecnica') {
      for (const tipo of ['PORTADA', 'CALENDARIO', 'ANEXO_TECNICO'] as const) {
        const doc = await DocumentoService.generar(p.id, tipo, user);
        if (tipo === 'ANEXO_TECNICO') {
          await DocumentoModel.setEstado(doc.id, 'EN_REVISION_TECNICA');
          await BitacoraService.registrar({ dependenciaId: dep.id, usuarioId: user.id, accion: 'DOCUMENTO_ENVIAR_A_REVISION_TECNICA', entidad: 'Documento', entidadId: doc.id });
        }
      }
      // Dos licitantes registrados para probar «Evaluar propuestas» (los archivos están en docs/ejemplos-propuestas).
      for (const [razonSocial, rfc] of [['Comercializadora del Bajío S.A. de C.V.', 'CBA010203AB1'], ['Soluciones Express S.A. de C.V.', 'SEX040506CD2']] as const) {
        await prisma.licitante.create({ data: { procedimientoId: p.id, razonSocial, rfc } });
      }
    }
  }
  return DEMO.length;
}
