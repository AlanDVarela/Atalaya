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
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}
