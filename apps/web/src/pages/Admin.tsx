import { ESTADOS_TRAMITE, PERMISOS, ROLES, TRAMITE_ETIQUETA, permisosDe, type Rol, type TipoTramite } from '@licitaia/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, KeyRound, Pencil, Plus, ShieldCheck, UserCheck, UserX, Users } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Card, EmptyState, ErrorMsg, Field, Input, LargeTitle, Modal, Segmented } from '../components/ui';
import { api, type DependenciaDetalle, type ResumenAdmin, type TramiteAdmin } from '../lib/api';
import { ROL_ETIQUETA, useAuth } from '../lib/auth';
import { PERMISO_INFO, ROL_DESCRIPCION } from '../lib/permisos-info';
import { Usuarios } from './Usuarios';

type Tab = 'resumen' | 'usuarios' | 'areas' | 'roles' | 'tramites';
const TABS: { id: Tab; label: string }[] = [
  { id: 'resumen', label: 'Resumen' }, { id: 'usuarios', label: 'Usuarios' }, { id: 'areas', label: 'Áreas' }, { id: 'roles', label: 'Roles y permisos' }, { id: 'tramites', label: 'Trámites' },
];

/** Panel de administración: cifras, usuarios, áreas (dependencias) y la matriz de roles y permisos. */
export function Admin() {
  const [sp, setSp] = useSearchParams();
  const t = sp.get('tab');
  const tab: Tab = TABS.some((x) => x.id === t) ? (t as Tab) : 'resumen';
  return (
    <>
      <LargeTitle sub="Cuentas, áreas y permisos de la plataforma">Administración</LargeTitle>
      <div className="mb-6 overflow-x-auto">
        <Segmented opciones={TABS} valor={tab} onChange={(id) => setSp(id === 'resumen' ? {} : { tab: id })} />
      </div>
      {tab === 'resumen' && <Resumen irA={(id) => setSp({ tab: id })} />}
      {tab === 'usuarios' && <Usuarios embebido />}
      {tab === 'areas' && <Areas />}
      {tab === 'roles' && <Roles />}
      {tab === 'tramites' && <Tramites />}
    </>
  );
}

function Cifra({ icono, etiqueta, valor, nota, alerta, onClick }: { icono: ReactNode; etiqueta: string; valor: number; nota?: string; alerta?: boolean; onClick?: () => void }) {
  const cuerpo = (
    <>
      <div className="flex items-center gap-2 text-[13px] text-muted">{icono}{etiqueta}</div>
      <div className={`tabular mt-2 text-[30px] font-semibold leading-none tracking-[-0.02em] ${alerta && valor > 0 ? 'text-warn' : ''}`}>{valor}</div>
      {nota && <div className="mt-2 text-[12px] text-muted">{nota}</div>}
    </>
  );
  return onClick
    ? <button onClick={onClick} className="rounded-xl border border-sep bg-card p-4 text-left shadow-card transition hover:bg-surface-2">{cuerpo}</button>
    : <div className="rounded-xl border border-sep bg-card p-4 shadow-card">{cuerpo}</div>;
}

function Resumen({ irA }: { irA: (t: Tab) => void }) {
  const r = useQuery({ queryKey: ['admin-resumen'], queryFn: () => api<ResumenAdmin>('/admin/resumen') });
  if (r.error) return <ErrorMsg error={r.error} />;
  if (!r.data) return <p className="text-muted">Cargando…</p>;
  const d = r.data;
  const max = Math.max(1, ...Object.values(d.porRol));
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Cifra icono={<Users size={14} aria-hidden />} etiqueta="Usuarios activos" valor={d.activos} nota={`${d.usuarios} en total`} onClick={() => irA('usuarios')} />
        <Cifra icono={<UserX size={14} aria-hidden />} etiqueta="Desactivados" valor={d.desactivados} onClick={() => irA('usuarios')} />
        <Cifra icono={<KeyRound size={14} aria-hidden />} etiqueta="Cambio de contraseña pendiente" valor={d.cambioPendiente} alerta nota="Aún no estrenan su contraseña" onClick={() => irA('usuarios')} />
        <Cifra icono={<UserCheck size={14} aria-hidden />} etiqueta="Sin entrar en 30 días" valor={d.sinAcceso30d} alerta nota="Candidatos a desactivar" onClick={() => irA('usuarios')} />
        <Cifra icono={<ShieldCheck size={14} aria-hidden />} etiqueta="Sesiones abiertas" valor={d.sesionesActivas} />
        <Cifra icono={<ShieldCheck size={14} aria-hidden />} etiqueta="Accesos fallidos (24 h)" valor={d.fallosLogin24h} alerta nota="Muchos seguidos pueden ser un ataque" />
        <Cifra icono={<Users size={14} aria-hidden />} etiqueta="Áreas" valor={d.dependencias} onClick={() => irA('areas')} />
      </div>

      <Card className="p-5">
        <h2 className="mb-4 text-[16px] font-semibold">Usuarios activos por rol</h2>
        <ul className="space-y-3">
          {ROLES.map((rol) => (
            <li key={rol} className="grid grid-cols-[150px_1fr_32px] items-center gap-3 text-[14px]">
              <span>{ROL_ETIQUETA[rol]}</span>
              <span className="h-2 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-primary" style={{ width: `${((d.porRol[rol] ?? 0) / max) * 100}%` }} /></span>
              <span className="tabular text-right text-muted">{d.porRol[rol] ?? 0}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="p-5 text-[14px]">
        <h2 className="mb-2 text-[16px] font-semibold">Más herramientas</h2>
        <ul className="space-y-1 text-ink-2">
          <li><Link className="text-accent underline" to="/bitacora">Bitácora</Link>: registro inalterable de cada cambio de cuenta.</li>
          <li><Link className="text-accent underline" to="/consumo-ia">Consumo de IA</Link>: gasto y tope.</li>
          <li><Link className="text-accent underline" to="/ajustes">Ajustes</Link>: tu cuenta, seguridad y preferencias.</li>
        </ul>
      </Card>
    </div>
  );
}

function Areas() {
  const qc = useQueryClient();
  const deps = useQuery({ queryKey: ['dependencias-detalle'], queryFn: () => api<DependenciaDetalle[]>('/dependencias') });
  const refrescar = () => { void qc.invalidateQueries({ queryKey: ['dependencias-detalle'] }); void qc.invalidateQueries({ queryKey: ['dependencias'] }); void qc.invalidateQueries({ queryKey: ['usuarios'] }); };
  const [edit, setEdit] = useState<{ id?: string; nombre: string; municipio: string } | null>(null);

  const guardar = useMutation({
    mutationFn: (d: { id?: string; nombre: string; municipio: string }) =>
      d.id ? api(`/dependencias/${d.id}`, { method: 'PATCH', body: { nombre: d.nombre, municipio: d.municipio } }) : api('/dependencias', { body: { nombre: d.nombre, municipio: d.municipio } }),
    onSuccess: () => { setEdit(null); refrescar(); },
  });
  const enviar = (e: FormEvent) => { e.preventDefault(); if (edit) guardar.mutate(edit); };

  const lista = deps.data ?? [];
  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-4">
        <p className="text-[14px] text-muted">Cada solicitud y cada persona pertenece a un área. Una persona solo ve lo de su propia área.</p>
        <Button onClick={() => setEdit({ nombre: '', municipio: '' })}><Plus size={16} aria-hidden />Nueva área</Button>
      </div>
      <ErrorMsg error={deps.error} />
      {deps.data && lista.length === 0 && <Card><EmptyState titulo="Aún no hay áreas" /></Card>}
      {lista.length > 0 && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-[14px]">
            <caption className="sr-only">Áreas (dependencias)</caption>
            <thead className="bg-surface-2 text-[12px] font-medium text-muted">
              <tr><th scope="col" className="px-4 py-3">Área</th><th scope="col" className="px-4 py-3">Municipio</th><th scope="col" className="px-4 py-3">Usuarios activos</th><th scope="col" className="px-4 py-3">Solicitudes</th><th scope="col" className="w-12 px-2 py-3"><span className="sr-only">Editar</span></th></tr>
            </thead>
            <tbody>
              {lista.map((d) => (
                <tr key={d.id} className="h-[52px] border-t border-sep hover:bg-surface-2">
                  <td className="px-4 py-2 font-medium">{d.nombre}</td>
                  <td className="px-4 py-2 text-ink-2">{d.municipio ?? '—'}</td>
                  <td className="tabular px-4 py-2">{d.usuariosActivos}<span className="text-muted"> / {d.usuarios}</span></td>
                  <td className="tabular px-4 py-2">{d.procedimientos}</td>
                  <td className="px-2 py-2"><button aria-label={`Editar ${d.nombre}`} onClick={() => setEdit({ id: d.id, nombre: d.nombre, municipio: d.municipio ?? '' })} className="grid size-10 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink"><Pencil size={16} aria-hidden /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      <Modal abierto={!!edit} titulo={edit?.id ? 'Editar área' : 'Nueva área'} onClose={() => setEdit(null)}>
        <form onSubmit={enviar} className="space-y-4">
          <Field label="Nombre"><Input autoFocus value={edit?.nombre ?? ''} onChange={(e) => setEdit((x) => x && { ...x, nombre: e.target.value })} /></Field>
          <Field label="Municipio (opcional)"><Input value={edit?.municipio ?? ''} onChange={(e) => setEdit((x) => x && { ...x, municipio: e.target.value })} /></Field>
          <ErrorMsg error={guardar.error} />
          <div className="flex justify-end gap-2">
            <Button type="button" variante="secondary" onClick={() => setEdit(null)}>Cancelar</Button>
            <Button type="submit" disabled={guardar.isPending || (edit?.nombre.trim().length ?? 0) < 3}>Guardar</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

function Roles() {
  const { usuario } = useAuth();
  const claves = Object.keys(PERMISOS) as (keyof typeof PERMISOS)[];
  const grupos = [...new Set(claves.map((p) => PERMISO_INFO[p]?.grupo ?? 'Otros'))];
  return (
    <div className="space-y-4">
      <p className="text-[14px] text-muted">Qué puede hacer cada rol. Se define en código (una sola tabla) y el servidor la aplica en cada petición; aquí solo se consulta.</p>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-[13px]">
          <caption className="sr-only">Permisos por rol</caption>
          <thead className="bg-surface-2 text-[12px] font-medium text-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Permiso</th>
              {ROLES.map((r) => <th key={r} scope="col" className={`px-2 py-3 text-center ${usuario?.rol === r ? 'text-ink' : ''}`}>{ROL_ETIQUETA[r]}</th>)}
            </tr>
          </thead>
          <tbody>
            {grupos.map((g) => (
              <FilasGrupo key={g} grupo={g} claves={claves.filter((p) => (PERMISO_INFO[p]?.grupo ?? 'Otros') === g)} />
            ))}
          </tbody>
        </table>
      </Card>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ROLES.map((r) => (
          <Card key={r} className="p-4">
            <div className="font-semibold">{ROL_ETIQUETA[r]}</div>
            <p className="mt-1 text-[13px] text-ink-2">{ROL_DESCRIPCION[r as Rol]}</p>
            <p className="tabular mt-2 text-[12px] text-muted">{permisosDe(r).length} permisos</p>
          </Card>
        ))}
      </div>
    </div>
  );
}

function FilasGrupo({ grupo, claves }: { grupo: string; claves: (keyof typeof PERMISOS)[] }) {
  return (
    <>
      <tr className="border-t border-sep bg-bg"><th scope="colgroup" colSpan={ROLES.length + 1} className="px-4 py-2 text-left text-[12px] font-semibold uppercase tracking-wide text-muted">{grupo}</th></tr>
      {claves.map((p) => (
        <tr key={p} className="border-t border-sep">
          <th scope="row" className="px-4 py-2 text-left font-normal"><span className="block font-medium">{PERMISO_INFO[p]?.label ?? p}</span><span className="text-[12px] text-muted">{PERMISO_INFO[p]?.detalle}</span></th>
          {ROLES.map((r) => {
            const si = (PERMISOS[p] as readonly string[]).includes(r);
            return <td key={r} className="px-2 py-2 text-center">{si ? <Check size={16} className="mx-auto text-ok" aria-label="Sí" /> : <span className="text-muted" aria-label="No">—</span>}</td>;
          })}
        </tr>
      ))}
    </>
  );
}

/** Derechos ARCO, incidentes de seguridad y soporte que registraron las personas. */
function Tramites() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin-tramites'], queryFn: () => api<TramiteAdmin[]>('/admin/tramites') });
  const estado = useMutation({
    mutationFn: ({ id, estado }: { id: string; estado: string }) => api(`/admin/tramites/${id}`, { method: 'PATCH', body: { estado } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-tramites'] }),
  });
  const lista = q.data ?? [];
  return (
    <>
      <p className="mb-4 text-[14px] text-muted">Solicitudes de derechos ARCO, reportes de incidentes de seguridad y soporte. El flujo de atención formal está por definir; aquí se consultan y se marca su avance.</p>
      <ErrorMsg error={q.error ?? estado.error} />
      {q.data && lista.length === 0 && <Card><EmptyState titulo="Aún no hay trámites" /></Card>}
      {lista.length > 0 && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[14px]">
            <caption className="sr-only">Trámites de las personas usuarias</caption>
            <thead className="bg-surface-2 text-[12px] font-medium text-muted"><tr><th scope="col" className="px-4 py-3">Folio</th><th scope="col" className="px-4 py-3">Tipo</th><th scope="col" className="px-4 py-3">Persona y detalle</th><th scope="col" className="px-4 py-3">Estado</th></tr></thead>
            <tbody>
              {lista.map((t) => (
                <tr key={t.id} className="border-t border-sep align-top">
                  <td className="tabular px-4 py-3 font-medium">{t.folio}<div className="text-[12px] font-normal text-muted">{new Date(t.creadoEn).toLocaleDateString('es-MX')}</div></td>
                  <td className="px-4 py-3">{TRAMITE_ETIQUETA[t.tipo as TipoTramite] ?? t.tipo}</td>
                  <td className="max-w-md px-4 py-3"><div className="font-medium">{t.nombre}</div><div className="text-[12px] text-muted">{t.email}</div><p className="mt-1 text-[13px] text-ink-2">{t.detalle}</p></td>
                  <td className="px-4 py-3"><select aria-label={`Estado de ${t.folio}`} value={t.estado} disabled={estado.isPending} onChange={(e) => estado.mutate({ id: t.id, estado: e.target.value })} className="min-h-9 rounded-lg border border-line-strong bg-card px-2 text-[13px]">{ESTADOS_TRAMITE.map((e) => <option key={e} value={e}>{e.replace('_', ' ').toLowerCase()}</option>)}</select></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
