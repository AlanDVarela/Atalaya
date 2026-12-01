import type { Rol } from '@licitaia/shared';

/** Texto en lenguaje llano para cada permiso de `PERMISOS` (la fuente de verdad sigue siendo packages/shared). */
export const PERMISO_INFO: Record<string, { grupo: string; label: string; detalle: string }> = {
  'procedimiento:ver': { grupo: 'Solicitudes', label: 'Ver solicitudes de su dependencia', detalle: 'Solo las de su propia dependencia; el administrador no ve contenido.' },
  'procedimiento:crear': { grupo: 'Solicitudes', label: 'Crear solicitudes', detalle: 'Abrir una nueva solicitud de compra.' },
  'procedimiento:editar': { grupo: 'Solicitudes', label: 'Capturar y editar', detalle: 'Llenar el cuestionario mientras está en borrador.' },
  'documento:generar': { grupo: 'Documentos', label: 'Generar documentos', detalle: 'Portada, calendario y anexo técnico.' },
  'documento:transicionar': { grupo: 'Documentos', label: 'Mover en el flujo de revisión', detalle: 'Enviar, aprobar, autorizar o rechazar según su etapa.' },
  'archivo:subir': { grupo: 'Documentos', label: 'Subir documentos de apoyo (PDF)', detalle: 'Con lectura OCR si están escaneadas.' },
  'evaluacion:gestionar': { grupo: 'Evaluación', label: 'Gestionar evaluación de propuestas', detalle: 'Licitantes, archivos y celdas de la matriz.' },
  'ia:redactar': { grupo: 'IA', label: 'Redacción asistida', detalle: 'La IA sugiere un borrador; la persona decide.' },
  'ia:importar': { grupo: 'IA', label: 'Importar bases a la captura', detalle: 'La IA propone datos y la persona los revisa.' },
  'ia:usar': { grupo: 'IA', label: 'Usar el asistente de IA', detalle: 'Preguntas sobre los documentos, con citas.' },
  'ia:uso': { grupo: 'Supervisión', label: 'Ver consumo de IA', detalle: 'Gasto, tokens y tope de gasto.' },
  'bitacora:ver': { grupo: 'Supervisión', label: 'Ver la bitácora', detalle: 'Registro inalterable de acciones.' },
  'usuarios:gestionar': { grupo: 'Administración', label: 'Gestionar usuarios', detalle: 'Crear, cambiar rol, restablecer, activar y desactivar.' },
  'dependencias:gestionar': { grupo: 'Administración', label: 'Gestionar áreas (dependencias)', detalle: 'Crear y renombrar dependencias.' },
};

export const ROL_DESCRIPCION: Record<Rol, string> = {
  REQUIRENTE: 'Captura la solicitud y genera sus documentos.',
  TECNICO: 'Revisa lo técnico y evalúa propuestas.',
  JURIDICO: 'Revisa lo jurídico antes de la autorización.',
  AUTORIDAD: 'Autoriza o rechaza los documentos.',
  CONTROL_INTERNO: 'Supervisa: bitácora y consumo de IA.',
  ADMIN: 'Administra cuentas y áreas; no ve el contenido de las solicitudes.',
};
