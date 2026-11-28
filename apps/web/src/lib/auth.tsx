import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { tienePermiso, type Permiso, type Rol } from '@licitaia/shared';
import { createContext, useCallback, useContext, useEffect, type ReactNode } from 'react';
import { EVENTO_SESION_EXPIRADA, api, type Usuario } from './api';

interface Ctx {
  usuario: Usuario | null;
  aiEnabled: boolean;
  cargando: boolean;
  /** Solo oculta lo que no corresponde: el servidor vuelve a verificar cada permiso. */
  puede: (permiso: Permiso) => boolean;
  entrar: (email: string, password: string) => Promise<void>;
  salir: () => Promise<void>;
  recargar: () => Promise<unknown>;
}
const AuthCtx = createContext<Ctx>({
  usuario: null, aiEnabled: false, cargando: true, puede: () => false,
  entrar: async () => {}, salir: async () => {}, recargar: async () => {},
});

/**
 * Deja la app sin sesión. No se usa `qc.clear()`: eliminaría la consulta `me` a la que está suscrito el
 * AuthProvider y la interfaz seguiría «con sesión» hasta recargar la página.
 */
function limpiarSesion(qc: QueryClient) {
  void qc.cancelQueries();
  qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
  qc.setQueryData(['me'], null);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['me'],
    queryFn: () => api<{ usuario: Usuario; aiEnabled: boolean }>('/auth/me').catch(() => null),
    retry: false,
  });

  // Si el servidor dice que la sesión ya no sirve (renovación fallida), se vuelve al login.
  useEffect(() => {
    const h = () => {
      limpiarSesion(qc);
    };
    window.addEventListener(EVENTO_SESION_EXPIRADA, h);
    return () => window.removeEventListener(EVENTO_SESION_EXPIRADA, h);
  }, [qc]);

  const usuario = data?.usuario ?? null;
  const puede = useCallback((p: Permiso) => !!usuario && tienePermiso(usuario.rol as Rol, p), [usuario]);

  const entrar = async (email: string, password: string) => {
    await api('/auth/login', { body: { email, password } });
    await qc.invalidateQueries({ queryKey: ['me'] });
  };
  const salir = async () => {
    await api('/auth/logout', { method: 'POST', body: {} }).catch(() => undefined);
    limpiarSesion(qc);
  };

  return (
    <AuthCtx.Provider value={{ usuario, aiEnabled: data?.aiEnabled ?? false, cargando: isLoading, puede, entrar, salir, recargar: () => qc.invalidateQueries({ queryKey: ['me'] }) }}>
      {children}
    </AuthCtx.Provider>
  );
}
export const useAuth = () => useContext(AuthCtx);

export const ROL_ETIQUETA: Record<string, string> = {
  REQUIRENTE: 'Área requirente', TECNICO: 'Área técnica', JURIDICO: 'Área jurídica',
  AUTORIDAD: 'Autoridad', CONTROL_INTERNO: 'Control interno', ADMIN: 'Administrador',
};
