import type { Permiso } from '@licitaia/shared';
import type { ReactNode } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { Card, EmptyState } from '../components/ui';
import { useAuth } from '../lib/auth';
import { Admin } from '../pages/Admin';
import { AsistenteGeneral } from '../pages/AsistenteGeneral';
import { Bitacora } from '../pages/Bitacora';
import { AceptarLegal } from '../pages/AceptarLegal';
import { Ajustes } from '../pages/Ajustes';
import { CapturaIA } from '../pages/CapturaIA';
import { CambiarPassword } from '../pages/CambiarPassword';
import { ConsumoIA } from '../pages/ConsumoIA';
import { Cuestionario } from '../pages/Cuestionario';
import { Expediente } from '../pages/Expediente';
import { Guia } from '../pages/Guia';
import { Legal } from '../pages/Legal';
import { Login } from '../pages/Login';
import { Panel } from '../pages/Panel';
import { Procedimientos } from '../pages/Procedimientos';
import { Layout } from './Layout';

const Cargando = () => <div className="grid min-h-screen place-items-center text-muted">Cargando…</div>;

/** Exige sesión. Con cambio de contraseña pendiente, solo deja ver /cambiar-password. */
function Protegido() {
  const { usuario, cargando } = useAuth();
  if (cargando) return <Cargando />;
  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.debeCambiarPassword) return <Navigate to="/cambiar-password" replace />;
  if (usuario.legalPendiente?.length) return <Navigate to="/aceptar-terminos" replace />;
  return <Layout><Outlet /></Layout>;
}

/** Oculta la pantalla si el rol no tiene el permiso (el servidor lo vuelve a verificar). */
function Requiere({ permiso, children }: { permiso: Permiso; children: ReactNode }) {
  const { puede } = useAuth();
  if (!puede(permiso)) return <Card><EmptyState titulo="No tienes acceso a esta sección" texto="Tu rol no incluye este permiso." /></Card>;
  return <>{children}</>;
}

/** Las URL viejas (/procedimientos/…) siguen funcionando: se redirigen a /solicitudes/…. */
function RedirigirSolicitudes() {
  const { pathname, search } = useLocation();
  return <Navigate to={pathname.replace(/^\/procedimientos/, '/solicitudes') + search} replace />;
}

function PasswordPendiente() {
  const { usuario, cargando } = useAuth();
  if (cargando) return <Cargando />;
  if (!usuario) return <Navigate to="/login" replace />;
  if (!usuario.debeCambiarPassword) return <Navigate to="/panel" replace />;
  return <CambiarPassword />;
}

/** Solo para quien ya inició sesión y aún debe aceptar lo legal. */
function LegalPendiente() {
  const { usuario, cargando } = useAuth();
  if (cargando) return <Cargando />;
  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.debeCambiarPassword) return <Navigate to="/cambiar-password" replace />;
  if (!usuario.legalPendiente?.length) return <Navigate to="/panel" replace />;
  return <AceptarLegal />;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/legal/:doc" element={<Legal />} />
      <Route path="/aceptar-terminos" element={<LegalPendiente />} />
      <Route path="/cambiar-password" element={<PasswordPendiente />} />
      <Route element={<Protegido />}>
        <Route path="/panel" element={<Panel />} />
        <Route path="/ayuda" element={<Guia />} />
        <Route path="/guia" element={<Navigate to="/ayuda" replace />} />
        <Route path="/asistente" element={<Requiere permiso="ia:usar"><AsistenteGeneral /></Requiere>} />
        <Route path="/procedimientos/*" element={<RedirigirSolicitudes />} />
        <Route path="/solicitudes" element={<Requiere permiso="procedimiento:ver"><Procedimientos /></Requiere>} />
        <Route path="/solicitudes/:id" element={<Requiere permiso="procedimiento:ver"><Expediente /></Requiere>} />
        <Route path="/solicitudes/:id/captura-ia" element={<Requiere permiso="ia:importar"><CapturaIA /></Requiere>} />
        <Route path="/solicitudes/:id/cuestionario/:paso" element={<Requiere permiso="procedimiento:editar"><Cuestionario /></Requiere>} />
        <Route path="/admin" element={<Requiere permiso="usuarios:gestionar"><Admin /></Requiere>} />
        <Route path="/usuarios" element={<Navigate to="/admin?tab=usuarios" replace />} />
        <Route path="/ajustes" element={<Ajustes />} />
        <Route path="/cuenta" element={<Navigate to="/ajustes" replace />} />
        <Route path="/consumo-ia" element={<Requiere permiso="ia:uso"><ConsumoIA /></Requiere>} />
        <Route path="/bitacora" element={<Requiere permiso="bitacora:ver"><Bitacora /></Requiere>} />
      </Route>
      <Route path="*" element={<Navigate to="/panel" replace />} />
    </Routes>
  );
}
