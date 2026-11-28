import type { Permiso } from '@licitaia/shared';
import type { ReactNode } from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { Card, EmptyState } from '../components/ui';
import { useAuth } from '../lib/auth';
import { AsistenteGeneral } from '../pages/AsistenteGeneral';
import { Bitacora } from '../pages/Bitacora';
import { CambiarPassword } from '../pages/CambiarPassword';
import { ConsumoIA } from '../pages/ConsumoIA';
import { Cuestionario } from '../pages/Cuestionario';
import { Expediente } from '../pages/Expediente';
import { Guia } from '../pages/Guia';
import { Login } from '../pages/Login';
import { Panel } from '../pages/Panel';
import { Pendiente } from '../pages/Pendiente';
import { Procedimientos } from '../pages/Procedimientos';
import { Usuarios } from '../pages/Usuarios';
import { Layout } from './Layout';

const Cargando = () => <div className="grid min-h-screen place-items-center text-muted">Cargando…</div>;

/** Exige sesión. Con cambio de contraseña pendiente, solo deja ver /cambiar-password. */
function Protegido() {
  const { usuario, cargando } = useAuth();
  if (cargando) return <Cargando />;
  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.debeCambiarPassword) return <Navigate to="/cambiar-password" replace />;
  return <Layout><Outlet /></Layout>;
}

/** Oculta la pantalla si el rol no tiene el permiso (el servidor lo vuelve a verificar). */
function Requiere({ permiso, children }: { permiso: Permiso; children: ReactNode }) {
  const { puede } = useAuth();
  if (!puede(permiso)) return <Card><EmptyState titulo="No tienes acceso a esta sección" texto="Tu rol no incluye este permiso." /></Card>;
  return <>{children}</>;
}

function PasswordPendiente() {
  const { usuario, cargando } = useAuth();
  if (cargando) return <Cargando />;
  if (!usuario) return <Navigate to="/login" replace />;
  if (!usuario.debeCambiarPassword) return <Navigate to="/panel" replace />;
  return <CambiarPassword />;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/cambiar-password" element={<PasswordPendiente />} />
      <Route element={<Protegido />}>
        <Route path="/panel" element={<Panel />} />
        <Route path="/guia" element={<Guia />} />
        <Route path="/asistente" element={<Requiere permiso="ia:usar"><AsistenteGeneral /></Requiere>} />
        <Route path="/procedimientos" element={<Requiere permiso="procedimiento:ver"><Procedimientos /></Requiere>} />
        <Route path="/procedimientos/:id" element={<Requiere permiso="procedimiento:ver"><Expediente /></Requiere>} />
        <Route path="/procedimientos/:id/cuestionario/:paso" element={<Requiere permiso="procedimiento:editar"><Cuestionario /></Requiere>} />
        <Route path="/alertas" element={<Requiere permiso="procedimiento:ver"><Pendiente titulo="Alertas" sub="Avisos de las reglas de validación de tus procedimientos" /></Requiere>} />
        <Route path="/cambios" element={<Requiere permiso="procedimiento:ver"><Pendiente titulo="Cambios" sub="Qué cambió entre versiones y qué documentos afecta" /></Requiere>} />
        <Route path="/usuarios" element={<Requiere permiso="usuarios:gestionar"><Usuarios /></Requiere>} />
        <Route path="/consumo-ia" element={<Requiere permiso="ia:uso"><ConsumoIA /></Requiere>} />
        <Route path="/bitacora" element={<Requiere permiso="bitacora:ver"><Bitacora /></Requiere>} />
      </Route>
      <Route path="*" element={<Navigate to="/panel" replace />} />
    </Routes>
  );
}
