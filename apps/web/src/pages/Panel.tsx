import { useQuery } from '@tanstack/react-query';
import { FilePlus2, Settings } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PASOS } from '@licitaia/shared';
import { ClasificacionBadge } from '../components/Clasificacion';
import { Button, Card, EmptyState, ErrorMsg, Input, Kpi, Select, StatusBadge } from '../components/ui';
import { api, type ProcedimientoResumen, type ResumenAdmin } from '../lib/api';
import { ROL_ETIQUETA, useAuth } from '../lib/auth';
import { avance, estadoPanel, estadoVisible, type EstadoPanel } from '../lib/estado';
import { Herramientas } from './Admin';

function Hero({ children, acciones }: { children: React.ReactNode; acciones?: React.ReactNode }) {
  const { usuario } = useAuth();
  const nombre = (usuario?.nombre ?? '').split(' ')[0];
  return (
    <section className="hero rounded-sm p-6 md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-semibold leading-[1.1] tracking-[-0.03em] md:text-[44px]">Hola, {nombre}</h1>
          <p className="mt-2 text-[14px] text-hero-muted">
            {ROL_ETIQUETA[usuario?.rol ?? ''] ?? usuario?.rol}, {usuario?.dependenciaNombre}
          </p>
        </div>
        {acciones && <div className="flex gap-2">{acciones}</div>}
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3">{children}</div>
    </section>
  );
}

const botonClaro = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-white px-4 text-[14px] font-medium text-hero transition hover:bg-white/90';
const botonCristal = 'cristal inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 text-[14px] font-medium text-hero-text transition hover:bg-white/15';

const PASO_NOMBRE: Record<string, string> = { generales: 'Datos generales', partidas: 'Partidas', requisitos: 'Requisitos', fechas: 'Fechas', portada: 'Portada y calendario' };

function PanelProcedimientos() {
  const { puede } = useAuth();
  const nav = useNavigate();
  const { data, isLoading, error } = useQuery({ queryKey: ['procedimientos'], queryFn: () => api<ProcedimientoResumen[]>('/procedimientos') });
  const [q, setQ] = useState('');
  const [filtro, setFiltro] = useState<'TODOS' | EstadoPanel>('TODOS');

  const conteo = useMemo(() => {
    const c = { BORRADOR: 0, EN_REVISION: 0, AUTORIZADO: 0 };
    for (const p of data ?? []) c[estadoPanel(p)]++;
    return c;
  }, [data]);

  const visibles = (data ?? []).filter(
    (p) => (filtro === 'TODOS' || estadoPanel(p) === filtro) && `${p.titulo} ${p.folio}`.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const sinDatos = (n: number) => (data && data.length === 0 ? 'Sin solicitudes todavía' : n === 1 ? 'solicitud' : 'solicitudes');

  return (
    <>
      <Hero
        acciones={
          <>
            {puede('procedimiento:crear') && <button className={botonClaro} onClick={() => nav('/solicitudes?nuevo=1')}><FilePlus2 size={16} aria-hidden />Nueva solicitud</button>}
            <Link to="/solicitudes" className={botonCristal}>Ver todos</Link>
          </>
        }
      >
        <Kpi etiqueta="En borrador" valor={conteo.BORRADOR} nota={sinDatos(conteo.BORRADOR)} />
        <Kpi etiqueta="En revisión" valor={conteo.EN_REVISION} nota={sinDatos(conteo.EN_REVISION)} />
                <Kpi etiqueta="Autorizados" valor={conteo.AUTORIZADO} nota={sinDatos(conteo.AUTORIZADO)} />
      </Hero>

      <div className="mb-4 mt-8 flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-[20px] font-semibold tracking-[-0.01em]">Solicitudes de compra</h2>
        <Input className="!w-56" placeholder="Buscar por título o folio" aria-label="Buscar solicitudes" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select className="!w-44" aria-label="Filtrar por estado" value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)}>
          <option value="TODOS">Todos los estados</option>
          <option value="BORRADOR">Borrador</option>
          <option value="EN_REVISION">En revisión</option>
          <option value="AUTORIZADO">Autorizado</option>
        </Select>
      </div>

      <ErrorMsg error={error} />
      {isLoading && <p className="text-muted">Cargando…</p>}
      {data && data.length === 0 && (
        <Card>
          <EmptyState titulo="Aún no hay solicitudes de compra en tu dependencia"
            texto={puede('procedimiento:crear') ? 'Crea el primero y el asistente te guiará paso a paso.' : 'El área requirente creará el primero.'}
            accion={puede('procedimiento:crear') ? <Button onClick={() => nav('/solicitudes?nuevo=1')}>Crear el primero</Button> : undefined} />
        </Card>
      )}
      {data && data.length > 0 && visibles.length === 0 && <Card><EmptyState titulo="Sin resultados" texto="Prueba con otra búsqueda o con otro estado." /></Card>}
      {visibles.length > 0 && (
        <ul className="grid gap-px border border-sep bg-sep sm:grid-cols-2 lg:grid-cols-3">
          {visibles.map((p) => {
            const sigue = PASOS.find((k) => !p.pasosCompletos.includes(k));
            return (
              <li key={p.id} className="bg-card">
                <Link to={`/solicitudes/${p.id}`} className="group relative flex h-full min-h-[200px] flex-col p-5 transition-colors hover:bg-surface-2">
                  <span className="absolute inset-y-0 left-0 w-0.5 origin-top scale-y-0 bg-primary transition-transform duration-300 ease-out group-hover:scale-y-100 group-focus-visible:scale-y-100" aria-hidden />
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] text-muted">{p.folio}</span>
                    <StatusBadge estado={estadoVisible(p)} />
                  </span>
                  <h3 className="mt-3 line-clamp-2 text-[16px] font-semibold leading-snug tracking-[-0.01em]">{p.titulo}</h3>
                  <span className="mt-2"><ClasificacionBadge valor={p.clasificacion} /></span>
                  <span className="mt-auto block pt-5">
                    <span className="mb-2 block text-[12px] text-ink-2">{sigue ? <>Sigue: <strong className="font-semibold text-ink">{PASO_NOMBRE[sigue]}</strong></> : 'Captura completa'}</span>
                    <span className="block h-1 bg-surface-2" role="progressbar" aria-valuenow={avance(p)} aria-valuemin={0} aria-valuemax={100} aria-label="Avance de captura">
                      <span className="block h-full bg-primary transition-all duration-500" style={{ width: `${avance(p)}%` }} />
                    </span>
                    <span className="tabular mt-2 flex justify-between text-[12px] text-muted">
                      <span>Captura {avance(p)} %</span>
                      <span>{new Date(p.creadoEn).toLocaleDateString('es-MX')}</span>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

/** El ADMIN no ve contenido de solicitudes: ve el estado de las cuentas y accesos directos a sus herramientas. */
function PanelAdmin() {
  const r = useQuery({ queryKey: ['admin-resumen'], queryFn: () => api<ResumenAdmin>('/admin/resumen') });
  const nav = useNavigate();
  const d = r.data;
  const nota = (n: number | undefined, uno: string, varios: string) => (n === undefined ? undefined : n === 1 ? uno : varios);
  return (
    <>
      <Hero acciones={<button className={botonClaro} onClick={() => nav('/admin')}><Settings size={16} aria-hidden />Administración</button>}>
        <Kpi etiqueta="Usuarios activos" valor={d?.activos ?? 0} nota={d ? `${d.usuarios} en total, ${d.desactivados} desactivados` : undefined} />
        <Kpi etiqueta="Contraseña pendiente" valor={d?.cambioPendiente ?? 0} nota={nota(d?.cambioPendiente, 'cuenta sin estrenar', 'cuentas sin estrenar')} />
        <Kpi etiqueta="Sin entrar en 30 días" valor={d?.sinAcceso30d ?? 0} nota="candidatas a desactivar" />
        <Kpi etiqueta="Sesiones abiertas" valor={d?.sesionesActivas ?? 0} nota="ahora mismo" />
        <Kpi etiqueta="Accesos fallidos" valor={d?.fallosLogin24h ?? 0} nota="en las últimas 24 horas" />
        <Kpi etiqueta="Áreas" valor={d?.dependencias ?? 0} nota="dependencias" />
      </Hero>
      <ErrorMsg error={r.error} />
      <div className="mt-8"><Herramientas pendientes={d?.cambioPendiente ?? 0} /></div>
    </>
  );
}

export function Panel() {
  const { puede } = useAuth();
  return puede('procedimiento:ver') ? <PanelProcedimientos /> : <PanelAdmin />;
}
