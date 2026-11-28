import type { Rol } from './index';

/**
 * Matriz de permisos (RBAC) como DATOS. Es la única fuente de verdad: el API la aplica con
 * `requierePermiso(...)` y el front solo la usa para ocultar lo que no corresponde.
 * Para cambiar quién puede qué, se edita esta tabla; no se agregan `if` por rol en otros archivos.
 */
export const PERMISOS = {
  /** Ver procedimientos de su dependencia (el ADMIN no ve contenido). */
  'procedimiento:ver': ['REQUIRENTE', 'TECNICO', 'JURIDICO', 'AUTORIDAD', 'CONTROL_INTERNO'],
  /** Crear y editar procedimientos en BORRADOR. */
  'procedimiento:crear': ['REQUIRENTE'],
  'procedimiento:editar': ['REQUIRENTE'],
  /** Generar documentos (anexo técnico, matriz, dictamen). */
  'documento:generar': ['REQUIRENTE', 'TECNICO'],
  /** Mover un documento en el flujo; la acción concreta la valida WorkflowService. */
  'documento:transicionar': ['REQUIRENTE', 'TECNICO', 'JURIDICO', 'AUTORIDAD'],
  /** Evaluación de propuestas: licitantes, archivos, celdas de la matriz. */
  'evaluacion:gestionar': ['TECNICO'],
  /** Asistente de redacción con IA (borrador). */
  'ia:redactar': ['REQUIRENTE', 'TECNICO'],
  /** Subir PDF a un procedimiento (se leen con OCR si son escaneados). */
  'archivo:subir': ['REQUIRENTE', 'TECNICO'],
  /** Asistente de IA sobre los documentos de un procedimiento. El ADMIN no ve contenido: no lo usa. */
  'ia:usar': ['REQUIRENTE', 'TECNICO', 'JURIDICO', 'AUTORIDAD', 'CONTROL_INTERNO'],
  /** Importar datos de un PDF a la captura (la IA propone; la persona revisa y guarda). */
  'ia:importar': ['REQUIRENTE'],
  /** Panel de consumo de IA. */
  'ia:uso': ['ADMIN', 'CONTROL_INTERNO'],
  'bitacora:ver': ['CONTROL_INTERNO', 'ADMIN'],
  'usuarios:gestionar': ['ADMIN'],
  'dependencias:gestionar': ['ADMIN'],
} as const satisfies Record<string, readonly Rol[]>;

export type Permiso = keyof typeof PERMISOS;

export const tienePermiso = (rol: Rol, permiso: Permiso): boolean =>
  (PERMISOS[permiso] as readonly Rol[]).includes(rol);

export const permisosDe = (rol: Rol): Permiso[] =>
  (Object.keys(PERMISOS) as Permiso[]).filter((p) => tienePermiso(rol, p));
