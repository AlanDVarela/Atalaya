import { useQuery } from '@tanstack/react-query';
import { FilePlus2, ScrollText, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Card, EmptyState, ErrorMsg, Input, Kpi, Select, StatusBadge } from '../components/ui';
import { api, type Dependencia, type ProcedimientoResumen, type UsuarioAdmin } from '../lib/api';
import { ROL_ETIQUETA, useAuth } from '../lib/auth';
import { avance, estadoPanel, estadoVisible, type EstadoPanel } from '../lib/estado';

function Hero({ children, acciones }: { children: React.ReactNode; acciones?: React.ReactNode }) {
  const { usuario } = useAuth();
  const nombre = (usuario?.nombre ?? '').split(' ')[0];
  return (
    <section className="hero rounded-[20px] p-6 md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-semibold leading-[1.1] tracking-[-0.03em] md:text-[44px]">Hola, {nombre}</h1>
          <p className="mt-2 text-[14px] text-hero-muted">
            {ROL_ETIQUETA[usuario?.rol ?? ''] ?? usuario?.rol} · {usuario?.dependenciaNombre}
          </p>
        </div>
        {acciones && <div className="flex gap-2">{acciones}</div>}
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</div>
    </section>
  );
}

const botonClaro = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-white px-4 text-[14px] font-medium text-hero transition hover:bg-white/90';
const botonCristal = 'cristal inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 text-[14px] font-medium text-hero-text transition hover:bg-white/15';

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
  const sinDatos = (n: number) => (data && data.length === 0 ? 'Sin procedimientos todavía' : n === 1 ? 'procedimiento' : 'procedimientos');

  return (
    <>
      <Hero
        acciones={
          <>
            {puede('procedimiento:crear') && <button className={botonClaro} onClick={() => nav('/procedimientos?nuevo=1')}><FilePlus2 size={16} aria-hidden />Nuevo procedimiento</button>}
            <Link to="/procedimientos" className={botonCristal}>Ver todos</Link>
            <Link to="/guia" className={botonCristal}>Guía</Link>
          </>
        }
      >
        <Kpi etiqueta="En borrador" valor={conteo.BORRADOR} nota={sinDatos(conteo.BORRADOR)} />
        <Kpi etiqueta="En revisión" valor={conteo.EN_REVISION} nota={sinDatos(conteo.EN_REVISION)} />
        <Kpi etiqueta="Con observaciones" valor={0} nota="Disponible en la siguiente iteración" />
        <Kpi etiqueta="Autorizados" valor={conteo.AUTORIZADO} nota={sinDatos(conteo.AUTORIZADO)} />
      </Hero>

      <div className="mb-4 mt-8 flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-[20px] font-semibold tracking-[-0.01em]">Procedimientos</h2>
        <Input className="!w-56" placeholder="Buscar por título o folio" aria-label="Buscar procedimientos" value={q} onChange={(e) => setQ(e.target.value)} />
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
          <EmptyState titulo="Aún no hay procedimientos en tu dependencia"
            texto={puede('procedimiento:crear') ? 'Crea el primero y el asistente te guiará paso a paso.' : 'El área requirente creará el primero.'}
            accion={puede('procedimiento:crear') ? <Button onClick={() => nav('/procedimientos?nuevo=1')}>Crear el primero</Button> : undefined} />
        </Card>
      )}
      {data && data.length > 0 && visibles.length === 0 && <Card><EmptyState titulo="Sin resultados" texto="Prueba con otra búsqueda o con otro estado." /></Card>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visibles.map((p) => (
          <Link key={p.id} to={`/procedimientos/${p.id}`}
            className="group rounded-xl border border-sep bg-card p-5 shadow-card transition hover:border-line-strong hover:shadow-card-hover">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[12px] text-muted">{p.folio}</span>
              <StatusBadge estado={estadoVisible(p)} />
            </div>
            <h3 className="mt-3 line-clamp-2 text-[16px] font-semibold leading-snug">{p.titulo}</h3>
            <div className="mt-4 h-1 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={avance(p)} aria-valuemin={0} aria-valuemax={100} aria-label="Avance de captura">
              <div className="h-full rounded-full bg-primary" style={{ width: `${avance(p)}%` }} />
            </div>
            <div className="tabular mt-2 flex justify-between text-[12px] text-muted">
              <span>Captura {avance(p)} %</span>
              <span>{new Date(p.creadoEn).toLocaleDateString('es-MX')}</span>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}

/** El ADMIN no ve contenido de procedimientos: solo conteos de usuarios y accesos directos. */
function PanelAdmin() {
  const usuarios = useQuery({ queryKey: ['usuarios'], queryFn: () => api<UsuarioAdmin[]>('/usuarios') });
  const deps = useQuery({ queryKey: ['dependencias'], queryFn: () => api<Dependencia[]>('/dependencias') });
  const us = usuarios.data ?? [];
  return (
    <>
      <Hero>
        <Kpi etiqueta="Usuarios activos" valor={us.filter((u) => u.activo).length} />
        <Kpi etiqueta="Desactivados" valor={us.filter((u) => !u.activo).length} />
        <Kpi etiqueta="Cambio de contraseña pendiente" valor={us.filter((u) => u.activo && u.debeCambiarPassword).length} />
        <Kpi etiqueta="Dependencias" valor={deps.data?.length ?? 0} />
      </Hero>
      <ErrorMsg error={usuarios.error} />
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Link to="/usuarios" className="flex items-start gap-4 rounded-xl border border-sep bg-card p-5 shadow-card transition hover:border-line-strong hover:shadow-card-hover">
          <span className="grid size-10 place-items-center rounded-lg bg-accent-soft text-accent"><Users size={20} aria-hidden /></span>
          <span><span className="block font-semibold">Usuarios</span><span className="text-[14px] text-muted">Crear cuentas, cambiar roles y restablecer contraseñas</span></span>
        </Link>
        <Link to="/bitacora" className="flex items-start gap-4 rounded-xl border border-sep bg-card p-5 shadow-card transition hover:border-line-strong hover:shadow-card-hover">
          <span className="grid size-10 place-items-center rounded-lg bg-accent-soft text-accent"><ScrollText size={20} aria-hidden /></span>
          <span><span className="block font-semibold">Bitácora</span><span className="text-[14px] text-muted">Registro inalterable de eventos de seguridad</span></span>
        </Link>
      </div>
    </>
  );
}

export function Panel() {
  const { puede } = useAuth();
  return puede('procedimiento:ver') ? <PanelProcedimientos /> : <PanelAdmin />;
}
