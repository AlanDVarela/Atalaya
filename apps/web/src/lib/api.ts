export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public detalle?: { campo: string; mensaje: string }[],
    /** Código estable del servidor (p. ej. DEBE_CAMBIAR_PASSWORD, LOGIN_BLOQUEADO). */
    public codigo?: string,
  ) {
    super(message);
  }
}

/** Defensa CSRF: el servidor exige este encabezado en toda petición que modifica datos. */
const BASE_HEADERS = { 'X-Requested-With': 'licitaia' };
export const EVENTO_SESION_EXPIRADA = 'licitaia:sesion-expirada';

type Init = { method?: string; body?: unknown; /** Permite cancelar la petición (p. ej. «Detener» en el chat). */ signal?: AbortSignal };

function enviar(path: string, init: Init) {
  const esForm = init.body instanceof FormData;
  return fetch(`/api${path}`, {
    method: init.method ?? (init.body ? 'POST' : 'GET'),
    headers: { ...BASE_HEADERS, ...(init.body && !esForm ? { 'Content-Type': 'application/json' } : {}) },
    body: esForm ? (init.body as FormData) : init.body ? JSON.stringify(init.body) : undefined,
    credentials: 'same-origin',
    signal: init.signal,
  });
}

// Una sola renovación a la vez: varias peticiones que fallan juntas comparten el mismo refresh.
let renovando: Promise<boolean> | null = null;
const renovar = () =>
  (renovando ??= fetch('/api/auth/refresh', { method: 'POST', headers: BASE_HEADERS, credentials: 'same-origin' })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => {
      renovando = null;
    }));

export async function api<T = unknown>(path: string, init: Init = {}): Promise<T> {
  let res = await enviar(path, init);
  // El access token dura 15 min: ante un 401 se intenta renovar una vez y se repite la petición.
  if (res.status === 401 && !path.startsWith('/auth/')) {
    if (await renovar()) res = await enviar(path, init);
    else window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA));
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA));
    throw new ApiError(res.status, data.error ?? 'Error inesperado', data.detalle, data.codigo);
  }
  return data as T;
}

export interface Usuario {
  id: string;
  nombre: string;
  rol: string;
  email: string;
  dependenciaId: string;
  dependenciaNombre?: string;
  debeCambiarPassword: boolean;
  /** Versión de la foto de perfil (null si no tiene). */
  fotoV?: string | null;
  cargo?: string | null;
  /** Documentos legales sin aceptar en su versión vigente. */
  legalPendiente?: string[];
}
export interface UsuarioAdmin extends Usuario {
  activo: boolean;
  dependenciaNombre: string;
  ultimoAcceso: string | null;
  creadoEn: string;
}
export interface Dependencia { id: string; nombre: string; municipio: string | null }
export interface MensajeEntrevista { id: string; rol: 'user' | 'assistant'; contenido: string; creadoEn: string }
export interface ItemCaptura { id: string; paso: string; etiqueta: string; hecho: boolean }
export interface EstadoEntrevista { mensajes: MensajeEntrevista[]; checklist: ItemCaptura[]; documentos: { listos: number; procesando: number } }
export interface Sesion { id: string; agente: string; ip: string; creadoEn: string; activa: boolean; actual: boolean }
export interface Tramite { id: string; folio: string; tipo: string; estado: string; creadoEn: string }
export interface TramiteAdmin extends Tramite { detalle: string; nombre: string; email: string }
export interface MisDatos {
  identidad: { nombre: string; correo: string; cargo: string | null; rol: string; dependencia: string };
  cuenta: { creadaEn: string; ultimoAcceso: string | null; tieneFoto: boolean };
  dispositivos: { sesiones: number; direccionesIp: string[]; navegadores: number };
  bitacora: { eventos: number };
  aceptaciones: { documento: string; version: string; aceptadoEn: string }[];
}
export interface DependenciaDetalle extends Dependencia { usuarios: number; usuariosActivos: number; procedimientos: number }
export interface ResumenAdmin {
  usuarios: number; activos: number; desactivados: number; cambioPendiente: number; sinAcceso30d: number;
  dependencias: number; sesionesActivas: number; fallosLogin24h: number; porRol: Record<string, number>;
}
export interface ProcedimientoResumen {
  id: string; folio: string; titulo: string; estado: string; clasificacion?: string; creadoEn: string;
  pasosCompletos: string[]; documentos: { tipo: string; estado: string }[];
}
export type TipoDoc = 'PORTADA' | 'CALENDARIO' | 'ANEXO_TECNICO';
export interface ProcedimientoDetalle extends ProcedimientoResumen {
  datos: Record<string, any>;
  precondiciones: Record<TipoDoc, { ok: boolean; motivo?: string }>;
  documentos: { id: string; tipo: string; estado: string; versionActual: number }[];
}
export interface Alerta { reglaId: string; severidad: 'ERROR' | 'ADVERTENCIA'; mensaje: string; fundamento: string | null; paso?: string }
export interface Accion { accion: string; hacia: string; requiereComentario: boolean }
export interface DocumentoDetalle {
  id: string; tipo: string; estado: string; versionActual: number;
  versiones: { version: number; creadoEn: string; conIA: boolean }[];
  accionesDisponibles: Accion[];
}

export type EstadoCelda = 'PENDIENTE' | 'CUMPLE' | 'NO_CUMPLE' | 'FALTA';
export interface Celda {
  estado: EstadoCelda; sugerido: EstadoCelda | null; evidencia: string | null;
  propuestaId: string | null; comentario: string | null; confirmada: boolean;
}
export interface PropuestaArchivo { id: string; nombreArchivo: string; formato: string; tamano: number; estadoExtraccion: 'OK' | 'SIN_TEXTO' | 'ERROR' }
export interface Matriz {
  requisitos: { id: string; descripcion: string; categoria: string; obligatorio: boolean; criterioEvaluacion: string }[];
  licitantes: { id: string; razonSocial: string; rfc: string | null; propuestas: PropuestaArchivo[] }[];
  celdas: Record<string, Record<string, Celda>>;
  alertas: Alerta[];
  bloqueada: boolean;
  progreso: { total: number; confirmadas: number; pendientes: number };
}

// ───── Archivos (PDF con OCR) y asistente de IA ─────
export type EstadoArchivo = 'PROCESANDO' | 'LISTO' | 'ERROR';
export interface ArchivoResumen {
  id: string; nombre: string; tamano: number; estado: EstadoArchivo; totalPaginas: number | null; error: string | null; creadoEn: string;
  paginasOcr?: number; paginasNativas?: number;
}
export interface PaginaTexto { pagina: number; origen: 'NATIVO' | 'OCR'; confianza: number | null; texto: string }
export interface PreguntaSugerida { id: string; orden: number; texto: string; orientativa: boolean }
export interface MensajeIA { id: string; rol: 'user' | 'assistant'; contenido: string; desdeCache: boolean; creadoEn: string; preguntaId?: string }
export interface ChatRespuesta {
  mensaje: MensajeIA; desdeCache: boolean; costoUsd: number; aviso: string;
  citas: { documento: number | null; pagina: number }[]; documentos: { id: string; nombre: string }[];
}
export interface UsoIAResumen {
  modo: 'real' | 'mock'; modelo: string; topeUsd: number; gastadoUsd: number; porcentaje: number;
  avisoOchentaPorCiento: boolean; topeAlcanzado: boolean;
  porFuncion: { funcion: string; llamadas: number; desdeCache: number; costoUsd: number }[];
  porDia: { dia: string; llamadas: number; costoUsd: number }[];
}

// ───── Asistente general (RAG) ─────
export interface FuenteRag { n: number; fuente: 'GENERAL' | 'RESUMEN' | 'DATOS' | 'ARCHIVO' | 'HISTORIAL' | 'AYUDA'; titulo: string; procedimientoId: string | null; folio: string | null; archivoId: string | null; pagina: number | null }
export interface MensajeRag { id: string; rol: 'user' | 'assistant'; contenido: string; creadoEn: string; fuentes: FuenteRag[] }
export interface RespuestaRag { mensaje: MensajeRag; fuentes: FuenteRag[]; consultados: number; costoUsd: number; aviso: string }
