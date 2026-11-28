import { z } from 'zod';

// ───────── Enumeraciones ─────────
export const ROLES = ['REQUIRENTE', 'TECNICO', 'JURIDICO', 'AUTORIDAD', 'CONTROL_INTERNO', 'ADMIN'] as const;
export type Rol = (typeof ROLES)[number];

export const TIPOS_DOCUMENTO = ['ANEXO_TECNICO', 'MATRIZ', 'DICTAMEN'] as const;
export type TipoDocumento = (typeof TIPOS_DOCUMENTO)[number];

export const ESTADOS_DOCUMENTO = [
  'BORRADOR',
  'EN_REVISION_TECNICA',
  'EN_REVISION_JURIDICA',
  'PENDIENTE_AUTORIZACION',
  'AUTORIZADO',
] as const;
export type EstadoDocumento = (typeof ESTADOS_DOCUMENTO)[number];

export const ACCIONES_WORKFLOW = [
  'ENVIAR_A_REVISION_TECNICA',
  'APROBAR_TECNICA',
  'APROBAR_JURIDICA',
  'AUTORIZAR',
  'RECHAZAR',
] as const;
export type AccionWorkflow = (typeof ACCIONES_WORKFLOW)[number];

export const TIPO_PROCEDIMIENTO = 'LICITACION_PUBLICA_BIENES_SERVICIOS' as const;

// ───────── Auth ─────────
export const LoginSchema = z.object({
  email: z.string().email('Correo no válido'),
  password: z.string().min(1, 'Escribe tu contraseña'),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const PASSWORD_MIN = 12;
export const PasswordNuevaSchema = z
  .string()
  .min(PASSWORD_MIN, `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres`)
  .max(128, 'La contraseña no puede pasar de 128 caracteres');
export const CambiarPasswordSchema = z.object({
  passwordActual: z.string().min(1, 'Escribe tu contraseña actual'),
  passwordNueva: PasswordNuevaSchema,
});
export type CambiarPasswordInput = z.infer<typeof CambiarPasswordSchema>;

// ───────── Administración de usuarios ─────────
export const UsuarioCrearSchema = z.object({
  email: z.string().trim().email('Correo no válido'),
  nombre: z.string().trim().min(2, 'Escribe el nombre').max(120),
  rol: z.enum(ROLES, { errorMap: () => ({ message: 'Elige un rol' }) }),
  dependenciaId: z.string().min(1, 'Elige una dependencia'),
});
export type UsuarioCrearInput = z.infer<typeof UsuarioCrearSchema>;

export const CambiarRolSchema = z.object({ rol: z.enum(ROLES, { errorMap: () => ({ message: 'Elige un rol' }) }) });

export const DependenciaCrearSchema = z.object({
  nombre: z.string().trim().min(3, 'Escribe el nombre de la dependencia').max(160),
  municipio: z.string().trim().max(80).optional(),
});

// ───────── Procedimiento ─────────
export const ProcedimientoCreateSchema = z.object({
  titulo: z.string().trim().min(5, 'Mínimo 5 caracteres').max(200),
});
export type ProcedimientoCreateInput = z.infer<typeof ProcedimientoCreateSchema>;

// ───────── Cuestionario guiado (un esquema por paso) ─────────
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha en formato AAAA-MM-DD');

// Opciones del formato estándar (docs_mvp/01_FORMATO_ESTANDAR.md)
export const TIPOS_CONTRATACION = ['BIENES', 'SERVICIOS'] as const;
export type TipoContratacion = (typeof TIPOS_CONTRATACION)[number];
export const TIPOS_CONTRATO = ['CERRADO', 'ABIERTO'] as const;
export const ADJUDICACIONES = ['POR_PARTIDA', 'UN_SOLO_PROVEEDOR'] as const;

export const ModuloServicioSchema = z.object({
  nombre: z.string().trim().min(2, 'Nombra el módulo'),
  descripcion: z.string().trim().min(5, 'Describe el módulo (mínimo 5 caracteres)'),
});

export const GeneralesSchema = z
  .object({
    objeto: z.string().trim().min(10, 'Describe el objeto de la contratación (mínimo 10 caracteres)'),
    areaRequirente: z.string().trim().min(2, 'Indica el área requirente'),
    justificacion: z.string().trim().min(10, 'Explica brevemente por qué se requiere'),
    tipoContratacion: z.enum(TIPOS_CONTRATACION).default('BIENES'),
    /** Anexo 1 §7 y §8: tipo de contrato, adjudicación y método de evaluación. */
    contrato: z
      .object({
        tipo: z.enum(TIPOS_CONTRATO).default('CERRADO'),
        adjudicacion: z.enum(ADJUDICACIONES).default('POR_PARTIDA'),
        metodoEvaluacion: z.literal('BINARIO').default('BINARIO'),
      })
      .default({}),
    /** Solo servicios: el memorándum del Anexo 1. */
    servicio: z
      .object({
        objetivo: z.string().trim().default(''),
        modulos: z.array(ModuloServicioSchema).default([]),
        formaEntrega: z.string().trim().default(''),
        lugarEntrega: z.string().trim().default(''),
        fechaFin: z.string().default(''),
      })
      .optional(),
  })
  .superRefine((g, ctx) => {
    if (g.tipoContratacion !== 'SERVICIOS') return;
    const faltan = (ruta: string, msg: string) => ctx.addIssue({ code: 'custom', path: ['servicio', ruta], message: msg });
    const sv = g.servicio;
    if (!sv || sv.objetivo.trim().length < 10) faltan('objetivo', 'Escribe el objetivo del servicio (mínimo 10 caracteres)');
    if (!sv || !sv.formaEntrega.trim()) faltan('formaEntrega', 'Indica la forma de entrega');
    if (!sv || !sv.lugarEntrega.trim()) faltan('lugarEntrega', 'Indica el lugar de entrega');
    if (!sv || !/^\d{4}-\d{2}-\d{2}$/.test(sv.fechaFin)) faltan('fechaFin', 'Indica la fecha final del contrato');
  });

export const EspecificacionSchema = z.object({
  concepto: z.string().trim().min(2, 'Escribe el concepto (por ejemplo: Memoria RAM)'),
  requisito: z.string().trim().min(1, 'Escribe el requisito (por ejemplo: 16 GB DDR4)'),
  obligatorio: z.boolean().default(true),
});

export const PartidaSchema = z.object({
  descripcion: z.string().trim().min(3, 'Describe la partida'),
  cantidad: z.coerce.number().positive('Debe ser mayor a 0'),
  unidad: z.string().trim().min(1, 'Indica la unidad'),
  montoMaximo: z.coerce.number().nonnegative('No puede ser negativo'),
  /** Anexo 1 (bienes): garantía por partida y tabla de especificaciones concepto / requisito. */
  garantia: z.string().trim().default(''),
  especificaciones: z.array(EspecificacionSchema).default([]),
});
export const PartidasSchema = z.object({
  partidas: z.array(PartidaSchema).min(1, 'Agrega al menos una partida'),
});

export const CATEGORIAS_REQUISITO = ['TECNICO', 'ADMINISTRATIVO', 'LEGAL'] as const;
export const RequisitoSchema = z.object({
  /** Lo asigna el servidor; permite que la matriz sobreviva a reordenar o editar requisitos. */
  id: z.string().optional(),
  categoria: z.enum(CATEGORIAS_REQUISITO),
  descripcion: z.string().trim().min(3, 'Describe el requisito'),
  obligatorio: z.boolean(),
  criterioEvaluacion: z.string().trim(),
});
/** Servicios: tabla de requisitos de experiencia (número, requisito, documentos que lo acreditan, justificación). */
export const ExperienciaSchema = z.object({
  requisito: z.string().trim().min(3, 'Describe el requisito de experiencia'),
  documentos: z.string().trim().min(3, 'Indica los documentos que lo acreditan'),
  justificacion: z.string().trim().min(3, 'Escribe la justificación'),
});
export const RequisitosSchema = z.object({
  requisitos: z.array(RequisitoSchema).min(1, 'Agrega al menos un requisito'),
  /** Obligaciones de los participantes (cartas, fichas técnicas, certificados…). */
  obligaciones: z.array(z.string().trim().min(3, 'Escribe la obligación')).default([]),
  experiencia: z.array(ExperienciaSchema).default([]),
});

// El orden de las fechas NO bloquea el guardado: lo revisa la regla REQ-005 y la captura lo avisa en vivo.
export const FechasSchema = z.object({
  fechas: z.object({ publicacion: fecha, aclaraciones: fecha, apertura: fecha, fallo: fecha }),
});
export const ETIQUETA_FECHA = {
  publicacion: 'la publicación de la convocatoria',
  aclaraciones: 'la junta de aclaraciones',
  apertura: 'la presentación y apertura',
  fallo: 'el fallo',
} as const;

export const PASOS = ['generales', 'partidas', 'requisitos', 'fechas'] as const;
export type Paso = (typeof PASOS)[number];

export const PASO_SCHEMAS = {
  generales: z.object({ generales: GeneralesSchema }),
  partidas: PartidasSchema,
  requisitos: RequisitosSchema,
  fechas: FechasSchema,
} as const;

export type Partida = z.infer<typeof PartidaSchema>;
export type Requisito = z.infer<typeof RequisitoSchema>;
/** Los datos guardados pueden ser anteriores a un campo nuevo: por eso se usa el tipo de ENTRADA (con opcionales). */
export type DatosProcedimiento = Partial<
  z.input<(typeof PASO_SCHEMAS)['generales']> &
    z.input<typeof PartidasSchema> &
    z.input<typeof RequisitosSchema> &
    z.input<typeof FechasSchema>
>;

// ───────── Alertas ─────────
export type Severidad = 'ERROR' | 'ADVERTENCIA';
export interface Alerta {
  reglaId: string;
  severidad: Severidad;
  mensaje: string;
  fundamento: string | null;
}

// ───────── Workflow ─────────
export const TransicionSchema = z.object({
  accion: z.enum(ACCIONES_WORKFLOW),
  comentario: z.string().trim().max(2000).optional(),
});

// ───────── IA ─────────
export const RedactarSchema = z.object({
  instruccion: z.string().trim().min(5).max(500),
  hechos: z.record(z.unknown()).default({}),
});

// ───── Licitantes, propuestas y matriz ─────
export const ESTADOS_EVALUACION = ['PENDIENTE', 'CUMPLE', 'NO_CUMPLE', 'FALTA'] as const;
export type EstadoEvaluacion = (typeof ESTADOS_EVALUACION)[number];

export const LicitanteCreateSchema = z.object({
  razonSocial: z.string().trim().min(3, 'Escribe la razón social (mínimo 3 caracteres)').max(200),
  rfc: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^([A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3})?$/, 'RFC no válido (12 o 13 caracteres)')
    .optional(),
});

export const CeldaUpdateSchema = z.object({
  requisitoId: z.string().min(1),
  licitanteId: z.string().min(1),
  estado: z.enum(['CUMPLE', 'NO_CUMPLE', 'FALTA']),
  comentario: z.string().trim().max(1000).optional(),
});

export * from './permisos';
export * from './plantillas';
