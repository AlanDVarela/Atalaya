import type { Usuario } from '@prisma/client';

export type MotivoFallo = 'DESCONOCIDO' | 'PASSWORD' | 'INACTIVO';
export type ResultadoAuth = { usuario: Usuario; motivo?: undefined } | { usuario: null; motivo: MotivoFallo; conocido?: Usuario };

/**
 * Punto de extensión para agregar SSO (Google / Microsoft por OIDC) sin tocar el modelo:
 * cada proveedor implementa esta interfaz y Usuario.proveedor dice cuál le corresponde.
 */
export interface AuthProvider {
  autenticar(email: string, password: string): Promise<ResultadoAuth>;
  verificarPassword(usuario: Usuario, password: string): Promise<boolean>;
}
