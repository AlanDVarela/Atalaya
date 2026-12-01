import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { tienePermiso, type Permiso, type Preferencias, type Rol } from '@licitaia/shared';
import { createContext, useCallback, useContext, useEffect, type ReactNode } from 'react';
import { EVENTO_SESION_EXPIRADA, api, type Usuario } from './api';

interface Ctx {
  usuario: Usuario | null;
  aiEnabled: boolean;
  preferencias: Preferencias;
  /** Valores fijados por política (no los cambia la persona). */
  politicas: { inactividadMinutos: number; mfaObligatorio: boolean };
  cargando: boolean;
  /** Solo oculta lo que no corresponde: el servidor vuelve a verificar cada permiso. */
  puede: (permiso: Permiso) => boolean;
  entrar: (email: string, password: string) => Promise<void>;
  salir: () => Promise<void>;
  recargar: () => Promise<unknown>;
}
export const PREFERENCIAS_BASE: Preferencias = { textoTamano: 'normal', altoContraste: false, idioma: 'es-MX', notificaciones: { asignaciones: true, vencimientos: true, ocultarContenidoSensible: true } };
const POLITICAS_BASE = { inactividadMinutos: 15, mfaObligatorio: true };
const AuthCtx = createContext<Ctx>({
  usuario: null, aiEnabled: false, preferencias: PREFERENCIAS_BASE, politicas: POLITICAS_BASE, cargando: true, puede: () => false,
  entrar: async () => {}, salir: async () => {}, recargar: async () => {},
});

/**
 * Deja la app sin sesión. No se usa `qc.clear()`: eliminaría la consulta `me` a la que está suscrito el
 * AuthProvider y la interfaz seguiría «con sesión» hasta recargar la página.
 */
/** Al salir no debe quedar nada de la persona en el navegador (borradores de preguntas, etc.). */
export function olvidarLocal() {
  try { sessionStorage.clear(); localStorage.clear(); } catch { /* sin acceso al almacenamiento */ }
}

function limpiarSesion(qc: QueryClient) {
  void qc.cancelQueries();
  qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
  qc.setQueryData(['me'], null);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['me'],
    queryFn: () => api<{ usuario: Usuario; aiEnabled: boolean; preferencias: Preferencias; politicas: { inactividadMinutos: number; mfaObligatorio: boolean } }>('/auth/me').catch(() => null),
    retry: false,
  });

  // Si el servidor dice que la sesión ya no sirve (renovación fallida), se vuelve al login.
  useEffect(() => {
    const h = () => {
      olvidarLocal();
      limpiarSesion(qc);
    };
    window.addEventListener(EVENTO_SESION_EXPIRADA, h);
    return () => window.removeEventListener(EVENTO_SESION_EXPIRADA, h);
  }, [qc]);

  const usuario = data?.usuario ?? null;
  const preferencias = data?.preferencias ?? PREFERENCIAS_BASE;
  // Accesibilidad: tamaño de texto, alto contraste e idioma se aplican a toda la interfaz.
  useEffect(() => {
    const r = document.documentElement;
    r.classList.toggle('texto-grande', preferencias.textoTamano === 'grande');
    r.classList.toggle('texto-muy-grande', preferencias.textoTamano === 'muy-grande');
    r.classList.toggle('alto-contraste', preferencias.altoContraste);
    r.lang = preferencias.idioma;
  }, [preferencias.textoTamano, preferencias.altoContraste, preferencias.idioma]);
  const puede = useCallback((p: Permiso) => !!usuario && tienePermiso(usuario.rol as Rol, p), [usuario]);

  const entrar = async (email: string, password: string) => {
    await api('/auth/login', { body: { email, password } });
    await qc.invalidateQueries({ queryKey: ['me'] });
  };
  const salir = async () => {
    await api('/auth/logout', { method: 'POST', body: {} }).catch(() => undefined);
    olvidarLocal();
    limpiarSesion(qc);
  };

  return (
    <AuthCtx.Provider value={{ usuario, aiEnabled: data?.aiEnabled ?? false, preferencias, politicas: data?.politicas ?? POLITICAS_BASE, cargando: isLoading, puede, entrar, salir, recargar: () => qc.invalidateQueries({ queryKey: ['me'] }) }}>
      {children}
    </AuthCtx.Provider>
  );
}
export const useAuth = () => useContext(AuthCtx);

export const ROL_ETIQUETA: Record<string, string> = {
  REQUIRENTE: 'Área requirente', TECNICO: 'Área técnica', JURIDICO: 'Área jurídica',
  AUTORIDAD: 'Autoridad', CONTROL_INTERNO: 'Control interno', ADMIN: 'Administrador',
};
