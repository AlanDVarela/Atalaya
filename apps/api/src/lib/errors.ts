export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public detalle?: unknown,
    /** Código estable para que el front reaccione sin leer el texto del mensaje. */
    public codigo?: string,
  ) {
    super(message);
  }
}
export const notFound = (what = 'Recurso') => new HttpError(404, `${what} no encontrado`);
export const forbidden = (msg = 'No tienes permiso para esta acción') => new HttpError(403, msg);
