import { CambiarPasswordSchema, PASSWORD_MIN, TIPOS_TRAMITE, TRAMITE_ETIQUETA, permisosDe, type Preferencias, type Rol, type TipoTramite } from '@licitaia/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Circle, Lock } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import pkg from '../../package.json';
import { Avatar, Button, Card, ErrorMsg, Field, Input, LargeTitle, Select, Textarea } from '../components/ui';
import { api, type MisDatos, type Sesion, type Tramite } from '../lib/api';
import { ROL_ETIQUETA, useAuth } from '../lib/auth';
import { PERMISO_INFO } from '../lib/permisos-info';

const SECCIONES = [
  { id: 'cuenta', label: 'Cuenta' }, { id: 'seguridad', label: 'Seguridad' }, { id: 'dispositivos', label: 'Dispositivos' }, { id: 'notificaciones', label: 'Notificaciones' },
  { id: 'accesibilidad', label: 'Accesibilidad e idioma' }, { id: 'ayuda', label: 'Ayuda y soporte' }, { id: 'datos', label: 'Mis datos' },
] as const;
type Seccion = (typeof SECCIONES)[number]['id'];

const fecha = (iso: string | null) => (iso ? new Date(iso).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : 'Nunca');

/** «Safari en macOS», a partir del agente de usuario. Es solo una etiqueta legible. */
function describirAgente(ua: string) {
  const nav = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Navegador';
  const so = /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Linux/.test(ua) ? 'Linux' : 'sistema desconocido';
  return `${nav} en ${so}`;
}

function Interruptor({ etiqueta, descripcion, valor, onChange, bloqueado, nota }: { etiqueta: string; descripcion?: string; valor: boolean; onChange?: (v: boolean) => void; bloqueado?: boolean; nota?: string }) {
  return (
    <div className="flex items-start gap-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-medium">{etiqueta}</div>
        {descripcion && <div className="text-[13px] text-muted">{descripcion}</div>}
        {nota && <div className="mt-1 flex items-center gap-1 text-[12px] text-muted"><Lock size={12} aria-hidden />{nota}</div>}
      </div>
      <button type="button" role="switch" aria-checked={valor} aria-label={etiqueta} disabled={bloqueado} onClick={() => onChange?.(!valor)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-60 ${valor ? 'bg-primary' : 'bg-line-strong'}`}>
        <span className={`absolute top-0.5 size-5 rounded-full bg-white transition-all ${valor ? 'left-[22px]' : 'left-0.5'}`} />
      </button>
    </div>
  );
}

const Bloque = ({ titulo, sub, children }: { titulo: string; sub?: string; children: ReactNode }) => (
  <Card className="mb-5 p-5"><h2 className="text-[16px] font-semibold">{titulo}</h2>{sub && <p className="mb-3 mt-0.5 text-[13px] text-muted">{sub}</p>}<div className={sub ? '' : 'mt-3'}>{children}</div></Card>
);

export function Ajustes() {
  const [sp, setSp] = useSearchParams();
  const s = sp.get('seccion');
  const seccion: Seccion = SECCIONES.some((x) => x.id === s) ? (s as Seccion) : 'cuenta';
  return (
    <>
      <LargeTitle sub="Tu cuenta, tu seguridad y cómo ves la plataforma">Ajustes</LargeTitle>
      <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Secciones de ajustes" className="flex gap-1 overflow-x-auto lg:block lg:space-y-1">
          {SECCIONES.map((x) => (
            <button key={x.id} onClick={() => setSp({ seccion: x.id })} aria-current={seccion === x.id ? 'page' : undefined}
              className={`block shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-left text-[14px] transition lg:w-full ${seccion === x.id ? 'bg-card font-semibold shadow-card ring-1 ring-sep' : 'text-ink-2 hover:bg-card/60'}`}>{x.label}</button>
          ))}
        </nav>
        <div className="min-w-0">
          {seccion === 'cuenta' && <Cuenta />}
          {seccion === 'seguridad' && <Seguridad />}
          {seccion === 'dispositivos' && <Dispositivos />}
          {seccion === 'notificaciones' && <Notificaciones />}
          {seccion === 'accesibilidad' && <Accesibilidad />}
          {seccion === 'ayuda' && <Soporte />}
          {seccion === 'datos' && <Datos />}
        </div>
      </div>
    </>
  );
}

function Cuenta() {
  const { usuario, recargar, salir } = useAuth();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [confirma, setConfirma] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [ok, setOk] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const requisitos = [
    { ok: nueva.length >= PASSWORD_MIN, texto: `Al menos ${PASSWORD_MIN} caracteres` },
    { ok: nueva.length > 0 && nueva === confirma, texto: 'Las dos contraseñas coinciden' },
    { ok: nueva.length > 0 && nueva !== actual, texto: 'Es distinta de la actual' },
  ];
  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null); setOk(false);
    const v = CambiarPasswordSchema.safeParse({ passwordActual: actual, passwordNueva: nueva });
    if (!v.success) return setError(new Error(v.error.issues[0]!.message));
    if (nueva !== confirma) return setError(new Error('Las contraseñas no coinciden'));
    setEnviando(true);
    try { await api('/auth/cambiar-password', { body: v.data }); setActual(''); setNueva(''); setConfirma(''); setOk(true); await recargar(); } catch (err) { setError(err as Error); } finally { setEnviando(false); }
  }
  const permisos = usuario ? permisosDe(usuario.rol as Rol) : [];
  const fila = (k: string, v: ReactNode) => <div className="flex justify-between gap-4"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>;
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Card className="p-5">
        <div className="mb-4 flex items-center gap-3">{usuario && <Avatar usuario={usuario} tamano={56} />}<h2 className="text-[16px] font-semibold">Datos de la cuenta</h2></div>
        <dl className="space-y-2 text-[14px]">
          {fila('Nombre', usuario?.nombre)}
          {fila('Dependencia', usuario?.dependenciaNombre ?? '—')}
          {fila('Cargo', usuario?.cargo || <span className="font-normal text-muted">Sin registrar</span>)}
          {fila('Correo', <span title="El correo no se puede cambiar">{usuario?.email}</span>)}
          {fila('Rol', ROL_ETIQUETA[usuario?.rol ?? ''] ?? usuario?.rol)}
        </dl>
        <p className="mt-3 text-[12px] text-muted">Tu nombre, cargo, dependencia y foto los administra el administrador de tu dependencia. El correo es de solo lectura.</p>
        <h3 className="mb-2 mt-5 text-[13px] font-medium text-muted">Lo que tu rol te permite</h3>
        <ul className="space-y-1 text-[13px]">{permisos.map((p) => <li key={p} className="flex items-center gap-2"><Check size={14} className="text-ok" aria-hidden />{PERMISO_INFO[p]?.label ?? p}</li>)}</ul>
        <div className="mt-5"><Button variante="secondary" onClick={() => void salir()}>Cerrar sesión</Button></div>
      </Card>
      <Card className="p-5">
        <h2 className="mb-3 text-[16px] font-semibold">Cambiar contraseña</h2>
        <form onSubmit={enviar} className="space-y-4" noValidate>
          <Field label="Contraseña actual"><Input type="password" autoComplete="current-password" value={actual} onChange={(e) => setActual(e.target.value)} /></Field>
          <Field label="Contraseña nueva"><Input type="password" autoComplete="new-password" value={nueva} onChange={(e) => setNueva(e.target.value)} /></Field>
          <Field label="Confirma la contraseña nueva"><Input type="password" autoComplete="new-password" value={confirma} onChange={(e) => setConfirma(e.target.value)} /></Field>
          <ul className="space-y-1 text-[13px]" aria-label="Requisitos de la contraseña">
            {requisitos.map((r) => <li key={r.texto} className={`flex items-center gap-2 ${r.ok ? 'text-ok' : 'text-muted'}`}>{r.ok ? <Check size={14} aria-hidden /> : <Circle size={14} aria-hidden />}<span>{r.texto}{r.ok ? ' (cumplido)' : ''}</span></li>)}
          </ul>
          <ErrorMsg error={error} />
          {ok && <p role="status" className="text-[13px] text-ok">Contraseña actualizada. Tus otras sesiones se cerraron.</p>}
          <Button type="submit" disabled={enviando} aria-busy={enviando}>{enviando ? 'Guardando…' : 'Guardar contraseña'}</Button>
        </form>
      </Card>
    </div>
  );
}

function useSesiones() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['sesiones'], queryFn: () => api<Sesion[]>('/auth/sesiones') });
  const refrescar = () => qc.invalidateQueries({ queryKey: ['sesiones'] });
  const cerrar = useMutation({ mutationFn: async (ids: string[]) => { for (const id of ids) await api(`/auth/sesiones/${id}`, { method: 'DELETE' }); }, onSuccess: refrescar });
  const cerrarOtras = useMutation({ mutationFn: () => api('/auth/sesiones/cerrar-otras', { method: 'POST', body: {} }), onSuccess: refrescar });
  return { q, cerrar, cerrarOtras };
}

function Seguridad() {
  const { politicas } = useAuth();
  const { q, cerrar, cerrarOtras } = useSesiones();
  const activas = (q.data ?? []).filter((s) => s.activa);
  return (
    <>
      <Bloque titulo="Verificación en dos pasos (MFA)" sub="Un segundo código además de tu contraseña.">
        <Interruptor etiqueta="Verificación en dos pasos" valor bloqueado nota="Obligatoria por política: no se puede desactivar." descripcion="Estado: activa." />
        <p className="rounded-lg bg-surface-2 px-3 py-2 text-[12px] text-muted">En esta versión es una <strong>simulación</strong>: aún no se pide un segundo código al entrar. El segundo factor real (TOTP o SSO) está pendiente (ver docs/CONTROLES_GOBIERNO.md).</p>
      </Bloque>
      <Bloque titulo="Bloqueo automático por inactividad">
        <p className="text-[14px]">Tu sesión se cierra sola tras <strong className="tabular">{politicas.inactividadMinutos} minutos</strong> sin actividad.</p>
        <p className="mt-1 flex items-center gap-1 text-[12px] text-muted"><Lock size={12} aria-hidden />Lo define la política de la institución; no se puede cambiar aquí.</p>
      </Bloque>
      <Bloque titulo="Sesiones activas" sub="Dónde está abierta tu cuenta ahora. Si no reconoces una, ciérrala y cambia tu contraseña.">
        <ErrorMsg error={q.error ?? cerrar.error ?? cerrarOtras.error} />
        {q.isLoading && <p className="text-muted">Cargando…</p>}
        {q.data && activas.length === 0 && <p className="text-[14px] text-muted">No hay sesiones activas.</p>}
        <ul className="divide-y divide-sep">
          {activas.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-medium">{describirAgente(s.agente)}{s.actual && <span className="ml-2 rounded-full bg-ok/10 px-2 py-0.5 text-[11px] font-medium text-ok">Este dispositivo</span>}</div>
                <div className="tabular text-[12px] text-muted">IP {s.ip || 'desconocida'}, desde {fecha(s.creadoEn)}</div>
              </div>
              {!s.actual && <Button variante="secondary" disabled={cerrar.isPending} onClick={() => cerrar.mutate([s.id])}>Cerrar sesión</Button>}
            </li>
          ))}
        </ul>
        {activas.filter((s) => !s.actual).length > 1 && <div className="mt-3"><Button variante="danger" disabled={cerrarOtras.isPending} onClick={() => cerrarOtras.mutate()}>Cerrar todas las demás</Button></div>}
      </Bloque>
    </>
  );
}

function Dispositivos() {
  const { q, cerrar } = useSesiones();
  // Un «dispositivo» es un navegador y sistema (simulado a partir de las sesiones de los últimos 30 días).
  const grupos = new Map<string, Sesion[]>();
  for (const s of q.data ?? []) { const k = describirAgente(s.agente); grupos.set(k, [...(grupos.get(k) ?? []), s]); }
  return (
    <Bloque titulo="Dispositivos vinculados" sub="Equipos desde los que entraste en los últimos 30 días. Desvincular cierra sus sesiones abiertas.">
      <p className="mb-3 rounded-lg bg-surface-2 px-3 py-2 text-[12px] text-muted">Lista <strong>simulada</strong> a partir de tus sesiones: aún no hay registro formal de dispositivos autorizados.</p>
      <ErrorMsg error={q.error ?? cerrar.error} />
      {q.data && grupos.size === 0 && <p className="text-[14px] text-muted">Sin dispositivos recientes.</p>}
      <ul className="divide-y divide-sep">
        {[...grupos.entries()].map(([nombre, ss]) => {
          const abiertas = ss.filter((s) => s.activa);
          return (
            <li key={nombre} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-medium">{nombre}{ss.some((s) => s.actual) && <span className="ml-2 rounded-full bg-ok/10 px-2 py-0.5 text-[11px] font-medium text-ok">Este dispositivo</span>}</div>
                <div className="tabular text-[12px] text-muted">Último acceso {fecha(ss[0]!.creadoEn)}, {abiertas.length ? `${abiertas.length} ${abiertas.length === 1 ? 'sesión abierta' : 'sesiones abiertas'}` : 'sin sesión abierta'}</div>
              </div>
              <Button variante="secondary" disabled={!abiertas.length || cerrar.isPending} onClick={() => cerrar.mutate(abiertas.map((s) => s.id))} title={abiertas.some((s) => s.actual) ? 'Incluye esta sesión: tendrás que entrar de nuevo' : undefined}>Desvincular</Button>
            </li>
          );
        })}
      </ul>
    </Bloque>
  );
}

function usePreferencias() {
  const { preferencias, recargar } = useAuth();
  const m = useMutation({ mutationFn: (p: Preferencias) => api('/auth/preferencias', { method: 'PUT', body: p }), onSuccess: () => recargar() });
  return { preferencias, guardar: (cambio: Partial<Preferencias>) => m.mutate({ ...preferencias, ...cambio }), m };
}

function Notificaciones() {
  const { preferencias: p, guardar, m } = usePreferencias();
  const n = p.notificaciones;
  return (
    <Bloque titulo="Notificaciones" sub="Qué avisos quieres recibir.">
      <p className="mb-2 rounded-lg bg-surface-2 px-3 py-2 text-[12px] text-muted">Guardamos tus preferencias, pero en esta versión <strong>todavía no se envían avisos</strong> (por correo o en pantalla).</p>
      <div className="divide-y divide-sep">
        <Interruptor etiqueta="Asignaciones" descripcion="Cuando te toque revisar o aprobar un documento." valor={n.asignaciones} onChange={(v) => guardar({ notificaciones: { ...n, asignaciones: v } })} />
        <Interruptor etiqueta="Vencimientos" descripcion="Cuando se acerque una fecha límite de la solicitud." valor={n.vencimientos} onChange={(v) => guardar({ notificaciones: { ...n, vencimientos: v } })} />
        <Interruptor etiqueta="Alertas de seguridad" descripcion="Accesos desde equipos nuevos, cambios en tu cuenta, etc." valor bloqueado nota="Siempre activas por seguridad." />
        <Interruptor etiqueta="Ocultar contenido sensible en pantalla de bloqueo" descripcion="Los avisos muestran «Tienes una notificación» y no el detalle de la solicitud." valor={n.ocultarContenidoSensible} onChange={(v) => guardar({ notificaciones: { ...n, ocultarContenidoSensible: v } })} />
      </div>
      <ErrorMsg error={m.error} />
    </Bloque>
  );
}

function Accesibilidad() {
  const { preferencias: p, guardar, m } = usePreferencias();
  return (
    <Bloque titulo="Accesibilidad e idioma">
      <div className="space-y-4">
        <Field label="Tamaño del texto" hint="Se aplica a toda la plataforma.">
          <Select value={p.textoTamano} onChange={(e) => guardar({ textoTamano: e.target.value as Preferencias['textoTamano'] })}>
            <option value="normal">Normal</option><option value="grande">Grande</option><option value="muy-grande">Muy grande</option>
          </Select>
        </Field>
        <div className="divide-y divide-sep"><Interruptor etiqueta="Alto contraste" descripcion="Textos y bordes más marcados." valor={p.altoContraste} onChange={(v) => guardar({ altoContraste: v })} /></div>
        <Field label="Idioma">
          <Select value={p.idioma} onChange={() => undefined}><option value="es-MX">Español (México)</option><option disabled>English (próximamente)</option></Select>
        </Field>
        <ErrorMsg error={m.error} />
      </div>
    </Bloque>
  );
}

function useTramites() {
  const qc = useQueryClient();
  const lista = useQuery({ queryKey: ['tramites'], queryFn: () => api<Tramite[]>('/tramites') });
  const crear = useMutation({ mutationFn: (d: { tipo: TipoTramite; detalle: string }) => api<Tramite>('/tramites', { body: d }), onSuccess: () => qc.invalidateQueries({ queryKey: ['tramites'] }) });
  return { lista, crear };
}

function FormTramite({ tipos, etiquetaBoton, placeholder }: { tipos: TipoTramite[]; etiquetaBoton: string; placeholder: string }) {
  const { crear } = useTramites();
  const [tipo, setTipo] = useState<TipoTramite>(tipos[0]!);
  const [detalle, setDetalle] = useState('');
  const folio = crear.data?.folio;
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); crear.mutate({ tipo, detalle }, { onSuccess: () => setDetalle('') }); }}>
      {tipos.length > 1 && <Field label="Tipo"><Select value={tipo} onChange={(e) => setTipo(e.target.value as TipoTramite)}>{tipos.map((t) => <option key={t} value={t}>{TRAMITE_ETIQUETA[t]}</option>)}</Select></Field>}
      <Field label="Cuéntanos"><Textarea value={detalle} maxLength={2000} placeholder={placeholder} onChange={(e) => setDetalle(e.target.value)} /></Field>
      <ErrorMsg error={crear.error} />
      {folio && <p role="status" className="text-[13px] text-ok">Recibimos tu solicitud. Tu folio es <strong className="tabular">{folio}</strong>.</p>}
      <Button type="submit" disabled={crear.isPending || detalle.trim().length < 10}>{etiquetaBoton}</Button>
    </form>
  );
}

function ListaTramites({ prefijo }: { prefijo: 'ARCO' | 'OTROS' }) {
  const { lista } = useTramites();
  const filas = (lista.data ?? []).filter((t) => (prefijo === 'ARCO') === t.tipo.startsWith('ARCO'));
  if (!filas.length) return null;
  return (
    <ul className="mt-4 divide-y divide-sep rounded-lg border border-sep text-[13px]">
      {filas.map((t) => <li key={t.id} className="flex flex-wrap items-center gap-2 px-3 py-2"><span className="tabular font-medium">{t.folio}</span><span className="flex-1">{TRAMITE_ETIQUETA[t.tipo as TipoTramite] ?? t.tipo}</span><span className="text-muted">{t.estado.replace('_', ' ').toLowerCase()}, {fecha(t.creadoEn)}</span></li>)}
    </ul>
  );
}

function Soporte() {
  return (
    <>
      <Bloque titulo="Mesa de ayuda">
        <p className="text-[14px] text-ink-2">Para dudas de uso o fallas: <strong>[POR DEFINIR: correo, teléfono y horario de la mesa de ayuda]</strong>.</p>
        <p className="mt-2 text-[14px]">También puedes leer la <Link to="/ayuda" className="text-accent underline">Ayuda</Link> de Atalaya.</p>
        <div className="mt-4"><FormTramite tipos={['SOPORTE']} etiquetaBoton="Pedir soporte" placeholder="Describe qué intentabas hacer y qué pasó." /></div>
      </Bloque>
      <Bloque titulo="Reportar un incidente de seguridad" sub="Si perdiste un equipo, alguien más usó tu cuenta o viste algo sospechoso, avísanos de inmediato.">
        <FormTramite tipos={['INCIDENTE_SEGURIDAD']} etiquetaBoton="Reportar incidente" placeholder="Qué pasó, cuándo y en qué equipo. No escribas contraseñas." />
        <ListaTramites prefijo="OTROS" />
      </Bloque>
      <Bloque titulo="Acerca de">
        <dl className="space-y-1 text-[14px]">
          <div className="flex justify-between"><dt className="text-muted">Versión de la app</dt><dd className="tabular font-medium">{pkg.version}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">Términos de uso</dt><dd><Link className="text-accent underline" to="/legal/terminos">Leer</Link></dd></div>
          <div className="flex justify-between"><dt className="text-muted">Aviso de privacidad</dt><dd><Link className="text-accent underline" to="/legal/privacidad">Leer</Link></dd></div>
        </dl>
      </Bloque>
    </>
  );
}

function Datos() {
  const d = useQuery({ queryKey: ['mis-datos'], queryFn: () => api<MisDatos>('/auth/mis-datos') });
  const x = d.data;
  const fila = (k: string, v: ReactNode) => <div className="flex justify-between gap-4 py-1.5"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>;
  return (
    <>
      <Bloque titulo="Qué datos tuyos guarda Atalaya" sub="Es lo que la plataforma tiene de ti hoy. Nunca incluye tu contraseña (solo una huella que no se puede revertir).">
        <ErrorMsg error={d.error} />
        {!x && !d.error && <p className="text-muted">Cargando…</p>}
        {x && (
          <dl className="divide-y divide-sep text-[14px]">
            {fila('Identidad', `${x.identidad.nombre}, ${x.identidad.correo}`)}
            {fila('Cargo y dependencia', `${x.identidad.cargo ?? 'Sin cargo registrado'}, ${x.identidad.dependencia}`)}
            {fila('Rol', ROL_ETIQUETA[x.identidad.rol] ?? x.identidad.rol)}
            {fila('Cuenta creada', fecha(x.cuenta.creadaEn))}
            {fila('Último acceso', fecha(x.cuenta.ultimoAcceso))}
            {fila('Fotografía de perfil', x.cuenta.tieneFoto ? 'Sí' : 'No')}
            {fila('Sesiones registradas', `${x.dispositivos.sesiones} (${x.dispositivos.navegadores} navegadores)`)}
            {fila('Direcciones IP vistas', x.dispositivos.direccionesIp.join(', ') || '—')}
            {fila('Eventos en la bitácora a tu nombre', x.bitacora.eventos)}
            {fila('Aceptaciones legales', x.aceptaciones.length ? x.aceptaciones.map((a) => `${a.documento === 'TERMINOS' ? 'Términos' : 'Privacidad'} v${a.version}`).join(', ') : 'Ninguna')}
          </dl>
        )}
        <p className="mt-3 text-[12px] text-muted">No pedimos tu ubicación por GPS. La dirección IP podría permitir inferir una ubicación aproximada. Detalle en el <Link className="text-accent underline" to="/legal/privacidad">aviso de privacidad</Link>.</p>
      </Bloque>
      <Bloque titulo="Ejercer mis derechos ARCO" sub="Acceso, rectificación, cancelación u oposición. Se genera un folio.">
        <p className="mb-3 rounded-lg bg-surface-2 px-3 py-2 text-[12px] text-muted">El formulario es una <strong>simulación</strong>: registra tu solicitud con folio, pero el flujo de atención con la unidad de transparencia aún no está definido [POR DEFINIR].</p>
        <FormTramite tipos={['ARCO_ACCESO', 'ARCO_RECTIFICACION', 'ARCO_CANCELACION', 'ARCO_OPOSICION']} etiquetaBoton="Enviar solicitud" placeholder="Qué dato quieres consultar, corregir, cancelar o por qué te opones a su uso." />
        <ListaTramites prefijo="ARCO" />
      </Bloque>
    </>
  );
}
