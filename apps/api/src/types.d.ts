import type { Rol } from '@licitaia/shared';

export interface AuthUser {
  id: string;
  dependenciaId: string;
  rol: Rol;
  nombre: string;
  email: string;
  dependenciaNombre: string;
  debeCambiarPassword: boolean;
  fotoKey?: string | null;
  cargo?: string | null;
  preferencias?: unknown;
  /** Documentos legales sin aceptar en su versión vigente. */
  legalPendiente?: string[];
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}
