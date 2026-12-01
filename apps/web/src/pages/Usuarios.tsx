import { ROLES, UsuarioCrearSchema, permisosDe, type Rol } from '@licitaia/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Plus, ShieldAlert } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Avatar, Button, Card, EmptyState, ErrorMsg, Field, Input, LargeTitle, Menu, Modal, Select, Sheet, StatusBadge } from '../components/ui';
import { PERMISO_INFO } from '../lib/permisos-info';
import { api, type Dependencia, type UsuarioAdmin } from '../lib/api';
import { ROL_ETIQUETA, useAuth } from '../lib/auth';

const NO_AUTO = 'No puedes modificar tu propia cuenta';
type Accion = { tipo: 'rol' | 'restablecer' | 'desactivar' | 'sesiones' | 'permisos' | 'editar'; usuario: UsuarioAdmin };

export function Usuarios({ embebido = false }: { embebido?: boolean }) {
  const { usuario: yo } = useAuth();
  const qc = useQueryClient();
  const usuarios = useQuery({ queryKey: ['usuarios'], queryFn: () => api<UsuarioAdmin[]>('/usuarios') });
  const deps = useQuery({ queryKey: ['dependencias'], queryFn: () => api<Dependencia[]>('/dependencias') });
  const refrescar = () => { void qc.invalidateQueries({ queryKey: ['admin-resumen'] }); return qc.invalidateQueries({ queryKey: ['usuarios'] }); };
  const archivoFoto = useRef<HTMLInputElement>(null);
  const [fotoDe, setFotoDe] = useState<UsuarioAdmin | null>(null);
  const subirFoto = useMutation({
    mutationFn: ({ id, archivo }: { id: string; archivo: File }) => { const fd = new FormData(); fd.append('foto', archivo); return api(`/usuarios/${id}/foto`, { method: 'PUT', body: fd }); },
    onSuccess: () => { void refrescar(); void qc.invalidateQueries({ queryKey: ['me'] }); },
  });
  const quitarFoto = useMutation({
    mutationFn: (id: string) => api(`/usuarios/${id}/foto`, { method: 'DELETE' }),
    onSuccess: () => { void refrescar(); void qc.invalidateQueries({ queryKey: ['me'] }); },
  });
  const [q, setQ] = useState('');
  const [fRol, setFRol] = useState('');
  const [fEstado, setFEstado] = useState('');
  const [edicion, setEdicion] = useState({ nombre: '', cargo: '', dependenciaId: '' });

  const [creando, setCreando] = useState(false);
  const [accion, setAccion] = useState<Accion | null>(null);
  const [rolNuevo, setRolNuevo] = useState('');
  const [temporal, setTemporal] = useState<{ email: string; clave: string } | null>(null);
  const [copiada, setCopiada] = useState(false);
  const [confirmo, setConfirmo] = useState(false);

  // formulario de alta
  const [f, setF] = useState({ email: '', nombre: '', rol: 'REQUIRENTE', dependenciaId: '' });
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [nuevaDep, setNuevaDep] = useState('');

  const crear = useMutation({
    mutationFn: (d: typeof f) => api<{ usuario: UsuarioAdmin; passwordTemporal: string }>('/usuarios', { body: d }),
    onSuccess: (r) => { setCreando(false); setF({ email: '', nombre: '', rol: 'REQUIRENTE', dependenciaId: '' }); mostrarClave(r.usuario.email, r.passwordTemporal); refrescar(); },
  });
  const cambiarRol = useMutation({
    mutationFn: ({ id, rol }: { id: string; rol: string }) => api(`/usuarios/${id}/rol`, { method: 'PATCH', body: { rol } }),
    onSuccess: () => { setAccion(null); refrescar(); },
  });
  const desactivar = useMutation({ mutationFn: (id: string) => api(`/usuarios/${id}/desactivar`, { method: 'POST', body: {} }), onSuccess: () => { setAccion(null); refrescar(); } });
  const reactivar = useMutation({ mutationFn: (id: string) => api(`/usuarios/${id}/reactivar`, { method: 'POST', body: {} }), onSuccess: refrescar });
  const editar = useMutation({
    mutationFn: ({ id, ...d }: { id: string; nombre: string; cargo: string; dependenciaId: string }) => api(`/usuarios/${id}`, { method: 'PATCH', body: d }),
    onSuccess: () => { setAccion(null); void refrescar(); },
  });
  const cerrarSesiones = useMutation({
    mutationFn: (id: string) => api(`/usuarios/${id}/cerrar-sesiones`, { method: 'POST', body: {} }),
    onSuccess: () => { setAccion(null); void refrescar(); },
  });
  const restablecer = useMutation({
    mutationFn: (u: UsuarioAdmin) => api<{ passwordTemporal: string }>(`/usuarios/${u.id}/restablecer-password`, { method: 'POST', body: {} }).then((r) => ({ r, u })),
    onSuccess: ({ r, u }) => { setAccion(null); mostrarClave(u.email, r.passwordTemporal); refrescar(); },
  });
  const crearDep = useMutation({
    mutationFn: (nombre: string) => api<Dependencia>('/dependencias', { body: { nombre } }),
    onSuccess: (d) => { qc.invalidateQueries({ queryKey: ['dependencias'] }); setF((x) => ({ ...x, dependenciaId: d.id })); setNuevaDep(''); },
  });

  function mostrarClave(email: string, clave: string) { setTemporal({ email, clave }); setCopiada(false); setConfirmo(false); }

  function enviar(e: FormEvent) {
    e.preventDefault();
    const v = UsuarioCrearSchema.safeParse(f);
    if (!v.success) return setErrorForm(v.error.issues[0]!.message);
    setErrorForm(null);
    crear.mutate(v.data);
  }

  async function copiar() {
    if (!temporal) return;
    await navigator.clipboard.writeText(temporal.clave).catch(() => undefined);
    setCopiada(true);
  }

  const todos = usuarios.data ?? [];
  const lista = todos.filter((u) =>
    (!fRol || u.rol === fRol) && (!fEstado || (fEstado === 'activo' ? u.activo : !u.activo)) &&
    `${u.nombre} ${u.email} ${u.dependenciaNombre}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
        {embebido ? <p className="text-[14px] text-muted">Quién puede entrar, con qué rol y en qué área.</p> : <LargeTitle sub="Gestiona quién puede entrar y con qué rol">Usuarios</LargeTitle>}
        <Button onClick={() => setCreando(true)}><Plus size={16} aria-hidden />Crear usuario</Button>
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Input className="!w-64" placeholder="Buscar por nombre, correo o área" aria-label="Buscar usuarios" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select className="!w-48" aria-label="Filtrar por rol" value={fRol} onChange={(e) => setFRol(e.target.value)}>
          <option value="">Todos los roles</option>
          {ROLES.map((r) => <option key={r} value={r}>{ROL_ETIQUETA[r]}</option>)}
        </Select>
        <Select className="!w-44" aria-label="Filtrar por estado" value={fEstado} onChange={(e) => setFEstado(e.target.value)}>
          <option value="">Todos los estados</option><option value="activo">Activos</option><option value="inactivo">Desactivados</option>
        </Select>
        <span className="tabular ml-auto text-[12px] text-muted">{lista.length} de {todos.length}</span>
      </div>

      <ErrorMsg error={usuarios.error ?? reactivar.error ?? subirFoto.error ?? quitarFoto.error} />
      <input ref={archivoFoto} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Elegir foto de perfil" tabIndex={-1}
        onChange={(e) => { const f = e.target.files?.[0]; if (f && fotoDe) subirFoto.mutate({ id: fotoDe.id, archivo: f }); e.target.value = ''; }} />
      {usuarios.isLoading && <p className="text-muted">Cargando…</p>}
      {usuarios.data && lista.length === 0 && <Card><EmptyState titulo={todos.length === 0 ? 'Aún no hay usuarios' : 'Sin resultados'} texto={todos.length === 0 ? undefined : 'Prueba con otra búsqueda o quita los filtros.'} /></Card>}
      {lista.length > 0 && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[14px]">
            <caption className="sr-only">Usuarios del sistema</caption>
            <thead className="bg-surface-2 text-[12px] font-medium text-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Usuario</th>
                <th scope="col" className="px-4 py-3">Rol</th>
                <th scope="col" className="px-4 py-3">Dependencia</th>
                <th scope="col" className="px-4 py-3">Estado</th>
                <th scope="col" className="px-4 py-3">Último acceso</th>
                <th scope="col" className="w-12 px-2 py-3"><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {lista.map((u) => {
                const soyYo = u.id === yo?.id;
                return (
                  <tr key={u.id} className="h-[52px] border-t border-sep transition hover:bg-surface-2">
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-3">
                        <Avatar usuario={u} tamano={36} />
                        <div className="min-w-0">
                          <div className="font-medium">{u.nombre}{soyYo && <span className="ml-2 text-[12px] font-normal text-muted">(tú)</span>}</div>
                          <div className="text-[12px] text-muted">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2">{ROL_ETIQUETA[u.rol] ?? u.rol}</td>
                    <td className="px-4 py-2 text-ink-2">{u.dependenciaNombre}</td>
                    <td className="px-4 py-2">
                      <StatusBadge estado={u.activo ? 'ACTIVO' : 'DESACTIVADO'} />
                      {u.activo && u.debeCambiarPassword && <div className="mt-1 text-[11px] text-warn">Cambio de contraseña pendiente</div>}
                    </td>
                    <td className="tabular px-4 py-2 text-[13px] text-muted">{u.ultimoAcceso ? new Date(u.ultimoAcceso).toLocaleString('es-MX') : 'Nunca'}</td>
                    <td className="px-2 py-2">
                      <Menu etiqueta={`Acciones para ${u.nombre}`} acciones={[
                        { label: 'Ver permisos', onClick: () => setAccion({ tipo: 'permisos', usuario: u }) },
                        { label: u.fotoV ? 'Cambiar foto' : 'Subir foto', onClick: () => { setFotoDe(u); archivoFoto.current?.click(); } },
                        ...(u.fotoV ? [{ label: 'Quitar foto', onClick: () => quitarFoto.mutate(u.id) }] : []),
                        { label: 'Editar nombre, cargo o área', onClick: () => { setEdicion({ nombre: u.nombre, cargo: (u as { cargo?: string | null }).cargo ?? '', dependenciaId: u.dependenciaId }); setAccion({ tipo: 'editar', usuario: u }); } },
                        { label: 'Cambiar rol', onClick: () => { setRolNuevo(u.rol); setAccion({ tipo: 'rol', usuario: u }); }, deshabilitada: soyYo ? NO_AUTO : undefined },
                        { label: 'Restablecer contraseña', onClick: () => setAccion({ tipo: 'restablecer', usuario: u }) },
                        { label: 'Cerrar sus sesiones', onClick: () => setAccion({ tipo: 'sesiones', usuario: u }) },
                        u.activo
                          ? { label: 'Desactivar', peligro: true, onClick: () => setAccion({ tipo: 'desactivar', usuario: u }), deshabilitada: soyYo ? NO_AUTO : undefined }
                          : { label: 'Reactivar', onClick: () => reactivar.mutate(u.id) },
                      ]} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      {/* Alta */}
      <Sheet abierto={creando} titulo="Crear usuario" onClose={() => setCreando(false)}>
        <form onSubmit={enviar} className="space-y-4" noValidate>
          <Field label="Correo"><Input type="email" autoComplete="off" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="Nombre completo"><Input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></Field>
          <Field label="Rol">
            <Select value={f.rol} onChange={(e) => setF({ ...f, rol: e.target.value })}>
              {ROLES.map((r) => <option key={r} value={r}>{ROL_ETIQUETA[r]}</option>)}
            </Select>
          </Field>
          <Field label="Dependencia" error={errorForm === 'Elige una dependencia' ? errorForm : undefined}>
            <Select value={f.dependenciaId} onChange={(e) => setF({ ...f, dependenciaId: e.target.value })}>
              <option value="">Elige una dependencia</option>
              {(deps.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
            </Select>
          </Field>
          <div className="flex gap-2">
            <Input placeholder="¿No está? Escribe una dependencia nueva" aria-label="Nombre de dependencia nueva" value={nuevaDep} onChange={(e) => setNuevaDep(e.target.value)} />
            <Button type="button" variante="secondary" disabled={nuevaDep.trim().length < 3 || crearDep.isPending} onClick={() => crearDep.mutate(nuevaDep.trim())}>Agregar</Button>
          </div>
          <ErrorMsg error={crearDep.error} />
          {errorForm && errorForm !== 'Elige una dependencia' && <p role="alert" className="text-[13px] text-err">{errorForm}</p>}
          <ErrorMsg error={crear.error} />
          <p className="text-[12px] text-muted">Se generará una contraseña temporal que verás una sola vez. La persona deberá cambiarla al entrar.</p>
          <div className="flex justify-end gap-2">
            <Button type="button" variante="secondary" onClick={() => setCreando(false)}>Cancelar</Button>
            <Button type="submit" disabled={crear.isPending}>Crear usuario</Button>
          </div>
        </form>
      </Sheet>

      {/* Cambiar rol */}
      <Modal abierto={accion?.tipo === 'rol'} titulo="Cambiar rol" onClose={() => setAccion(null)}>
        <p className="mb-3 text-[14px] text-ink-2">{accion?.usuario.nombre}. Sus sesiones abiertas se cerrarán de inmediato.</p>
        <Select aria-label="Rol nuevo" value={rolNuevo} onChange={(e) => setRolNuevo(e.target.value)}>
          {ROLES.map((r) => <option key={r} value={r}>{ROL_ETIQUETA[r]}</option>)}
        </Select>
        <div className="mt-3"><ErrorMsg error={cambiarRol.error} /></div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variante="secondary" onClick={() => setAccion(null)}>Cancelar</Button>
          <Button disabled={cambiarRol.isPending || rolNuevo === accion?.usuario.rol} onClick={() => accion && cambiarRol.mutate({ id: accion.usuario.id, rol: rolNuevo })}>Guardar</Button>
        </div>
      </Modal>

      {/* Permisos del usuario */}
      <Modal abierto={accion?.tipo === 'permisos'} titulo={`Permisos de ${accion?.usuario.nombre ?? ''}`} onClose={() => setAccion(null)}>
        <p className="mb-3 text-[13px] text-muted">{accion ? ROL_ETIQUETA[accion.usuario.rol] : ''}, {accion?.usuario.dependenciaNombre}. Los permisos vienen del rol.</p>
        <ul className="max-h-80 space-y-2 overflow-y-auto text-[14px]">
          {accion && permisosDe(accion.usuario.rol as Rol).map((p) => (
            <li key={p}><span className="font-medium">{PERMISO_INFO[p]?.label ?? p}</span><span className="block text-[12px] text-muted">{PERMISO_INFO[p]?.detalle}</span></li>
          ))}
        </ul>
        <div className="mt-5 flex justify-end"><Button onClick={() => setAccion(null)}>Cerrar</Button></div>
      </Modal>

      {/* Editar nombre o área */}
      <Modal abierto={accion?.tipo === 'editar'} titulo="Editar usuario" onClose={() => setAccion(null)}>
        <div className="space-y-4">
          <Field label="Nombre completo"><Input value={edicion.nombre} onChange={(e) => setEdicion({ ...edicion, nombre: e.target.value })} /></Field>
          <Field label="Cargo"><Input value={edicion.cargo} onChange={(e) => setEdicion({ ...edicion, cargo: e.target.value })} /></Field>
          <Field label="Área (dependencia)">
            <Select value={edicion.dependenciaId} onChange={(e) => setEdicion({ ...edicion, dependenciaId: e.target.value })}>
              {(deps.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
            </Select>
          </Field>
          {accion && edicion.dependenciaId !== accion.usuario.dependenciaId && <p className="text-[12px] text-warn">Al cambiar de área se cierran sus sesiones y pasará a ver solo lo de la nueva área.</p>}
          <ErrorMsg error={editar.error} />
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variante="secondary" onClick={() => setAccion(null)}>Cancelar</Button>
          <Button disabled={editar.isPending || edicion.nombre.trim().length < 2} onClick={() => accion && editar.mutate({ id: accion.usuario.id, nombre: edicion.nombre.trim(), cargo: edicion.cargo.trim(), dependenciaId: edicion.dependenciaId })}>Guardar</Button>
        </div>
      </Modal>

      <Modal abierto={accion?.tipo === 'sesiones'} titulo="¿Cerrar sus sesiones?" onClose={() => setAccion(null)}>
        <p className="text-[14px] text-ink-2">{accion?.usuario.nombre} tendrá que volver a iniciar sesión en todos sus dispositivos. Su contraseña no cambia.</p>
        <div className="mt-3"><ErrorMsg error={cerrarSesiones.error} /></div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variante="secondary" onClick={() => setAccion(null)}>Cancelar</Button>
          <Button disabled={cerrarSesiones.isPending} onClick={() => accion && cerrarSesiones.mutate(accion.usuario.id)}>Cerrar sesiones</Button>
        </div>
      </Modal>

      {/* Confirmaciones */}
      <Modal abierto={accion?.tipo === 'desactivar'} titulo="¿Desactivar usuario?" onClose={() => setAccion(null)}>
        <p className="text-[14px] text-ink-2">{accion?.usuario.nombre} ya no podrá entrar y sus sesiones se cerrarán. La cuenta no se borra y puede reactivarse.</p>
        <div className="mt-3"><ErrorMsg error={desactivar.error} /></div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variante="secondary" onClick={() => setAccion(null)}>Cancelar</Button>
          <Button variante="danger" disabled={desactivar.isPending} onClick={() => accion && desactivar.mutate(accion.usuario.id)}>Desactivar</Button>
        </div>
      </Modal>
      <Modal abierto={accion?.tipo === 'restablecer'} titulo="¿Restablecer contraseña?" onClose={() => setAccion(null)}>
        <p className="text-[14px] text-ink-2">Se generará una contraseña temporal para {accion?.usuario.nombre}. Sus sesiones abiertas se cerrarán y deberá cambiarla al entrar.</p>
        <div className="mt-3"><ErrorMsg error={restablecer.error} /></div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variante="secondary" onClick={() => setAccion(null)}>Cancelar</Button>
          <Button disabled={restablecer.isPending} onClick={() => accion && restablecer.mutate(accion.usuario)}>Restablecer</Button>
        </div>
      </Modal>

      {/* Contraseña temporal: se muestra una sola vez y no se puede cerrar sin confirmar */}
      <Modal abierto={!!temporal} titulo="Contraseña temporal">
        <p className="mb-3 text-[14px] text-ink-2">Para <strong>{temporal?.email}</strong></p>
        <div className="flex items-center gap-2 rounded-lg border border-line-strong bg-surface-2 p-3">
          <code className="flex-1 select-all break-all font-mono text-[16px] tracking-wide">{temporal?.clave}</code>
          <Button variante="secondary" onClick={() => void copiar()} aria-label="Copiar contraseña"><Copy size={14} aria-hidden />{copiada ? 'Copiada' : 'Copiar'}</Button>
        </div>
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-warn/10 p-3 text-[13px] text-warn">
          <ShieldAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
          <span>Se muestra una sola vez. Entrégala por un canal seguro.</span>
        </p>
        <label className="mt-4 flex items-center gap-2 text-[14px]">
          <input type="checkbox" className="size-4 accent-primary" checked={confirmo} onChange={(e) => setConfirmo(e.target.checked)} />
          Ya la copié
        </label>
        <div className="mt-5 flex justify-end"><Button disabled={!confirmo} onClick={() => setTemporal(null)}>Cerrar</Button></div>
      </Modal>
    </>
  );
}
