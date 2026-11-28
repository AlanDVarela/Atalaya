import type { Uso } from './costo';

export interface MensajeChat {
  rol: 'user' | 'assistant';
  contenido: string;
}
export interface SolicitudIA {
  modelo: string;
  /** Instrucciones fijas y resumen del formato (cambian poco). */
  sistemaBase: string;
  /** Texto de los documentos con marcadores [p. N]. Se manda con caché de prompts. */
  documentos: string;
  mensajes: MensajeChat[];
  maxTokens: number;
}
export interface RespuestaIA {
  texto: string;
  uso: Uso;
  modelo: string;
  /** fin | max_tokens | rechazo | otro */
  detenidoPor: 'fin' | 'max_tokens' | 'rechazo' | 'otro';
}

/** Punto único de contacto con el modelo. Hay una implementación real y una de pruebas. */
export interface ProveedorIA {
  /** `signal` permite cancelar la llamada (la persona detuvo la respuesta o cerró la página). */
  responder(s: SolicitudIA, opciones?: { signal?: AbortSignal }): Promise<RespuestaIA>;
}
