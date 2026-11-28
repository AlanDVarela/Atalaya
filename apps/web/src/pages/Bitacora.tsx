import { useQuery } from '@tanstack/react-query';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button, Card, EmptyState, ErrorMsg, GroupedList, Input, LargeTitle, ListRow, Select } from '../components/ui';
import { api } from '../lib/api';

interface Registro { id: number; accion: string; entidad: string; creadoEn: string; hash: string }

const ETIQUETA: Record<string, string> = {
  LOGIN: 'Inicio de sesión', LOGIN_FALLIDO: 'Inicio de sesión fallido', LOGOUT: 'Cierre de sesión', REFRESH_REVOCADO: 'Sesión reutilizada (revocada)',
  PASSWORD_CAMBIADA: 'Contraseña cambiada', PASSWORD_RESTABLECIDA: 'Contraseña restablecida', USUARIO_CREADO: 'Usuario creado', ROL_CAMBIADO: 'Rol cambiado',
  USUARIO_DESACTIVADO: 'Usuario desactivado', USUARIO_REACTIVADO: 'Usuario reactivado', PROCEDIMIENTO_CREADO: 'Solicitud de compra creada',
  CUESTIONARIO_GUARDADO: 'Captura guardada', DOCUMENTO_GENERADO: 'Documento generado', DOCUMENTO_EXPORTADO: 'Documento exportado',
  DOCUMENTO_ENVIAR_A_REVISION_TECNICA: 'Enviado a revisión técnica', DOCUMENTO_APROBAR_TECNICA: 'Aprobado por el área técnica', DOCUMENTO_APROBAR_JURIDICA: 'Aprobado por jurídico',
  DOCUMENTO_AUTORIZAR: 'Documento autorizado', DOCUMENTO_RECHAZAR: 'Documento rechazado', LICITANTE_REGISTRADO: 'Licitante registrado', PROPUESTA_CARGADA: 'Propuesta cargada',
  CELDA_CONFIRMADA: 'Celda de la matriz confirmada', SUGERENCIAS_CONFIRMADAS: 'Sugerencias confirmadas', ARCHIVO_SUBIDO: 'Archivo PDF subido', OCR_REINTENTADO: 'OCR reintentado',
  IA_CONSULTA: 'Consulta al asistente de IA', IA_REDACCION: 'Redacción con IA',
};
const etiqueta = (a: string) => ETIQUETA[a] ?? a.replaceAll('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());
const PAGINA = 25;

export function Bitacora() {
  const lista = useQuery({ queryKey: ['bitacora'], queryFn: () => api<Registro[]>('/bitacora') });
  const integridad = useQuery({ queryKey: ['bitacora-ok'], queryFn: () => api<{ integra: boolean; total: number; primerError: number | null }>('/bitacora/verificar') });
  const [q, setQ] = useState('');
  const [accion, setAccion] = useState('');
  const [mostrar, setMostrar] = useState(PAGINA);

  const acciones = useMemo(() => [...new Set((lista.data ?? []).map((r) => r.accion))].sort((a, b) => etiqueta(a).localeCompare(etiqueta(b))), [lista.data]);
  const filtrados = (lista.data ?? []).filter((r) => (!accion || r.accion === accion) && etiqueta(r.accion).toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <>
      <LargeTitle sub="Registro inalterable de cada acción">Bitácora</LargeTitle>
      {integridad.data && (
        <Card className="mb-6 flex items-center gap-3 p-4">
          {integridad.data.integra ? <ShieldCheck className="text-ok" aria-hidden /> : <ShieldAlert className="text-err" aria-hidden />}
          <div>
            <div className="font-semibold">{integridad.data.integra ? 'Integridad verificada' : `Cadena alterada en el registro ${integridad.data.primerError}`}</div>
            <div className="text-[13px] text-muted">{integridad.data.total} registros encadenados con SHA-256</div>
          </div>
        </Card>
      )}
      <ErrorMsg error={lista.error} />
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Input className="!w-60" placeholder="Buscar un evento" aria-label="Buscar un evento" value={q} onChange={(e) => { setQ(e.target.value); setMostrar(PAGINA); }} />
        <Select className="!w-64" aria-label="Filtrar por tipo de evento" value={accion} onChange={(e) => { setAccion(e.target.value); setMostrar(PAGINA); }}>
          <option value="">Todos los eventos</option>
          {acciones.map((a) => <option key={a} value={a}>{etiqueta(a)}</option>)}
        </Select>
        <span className="tabular ml-auto text-[12px] text-muted">{filtrados.length} {filtrados.length === 1 ? 'evento' : 'eventos'} (últimos 100)</span>
      </div>
      {lista.data && filtrados.length === 0 && <Card><EmptyState titulo="Sin eventos" texto="Prueba con otra búsqueda o con otro tipo de evento." /></Card>}
      {filtrados.length > 0 && (
        <GroupedList>
          {filtrados.slice(0, mostrar).map((r) => (
            <ListRow key={r.id} label={<span><span className="block font-medium">{etiqueta(r.accion)}</span><span className="text-[12px] text-muted">{r.entidad} · {new Date(r.creadoEn).toLocaleString('es-MX')}</span></span>} value={<code className="font-mono text-[12px]">{r.hash}</code>} />
          ))}
        </GroupedList>
      )}
      {filtrados.length > mostrar && <div className="mt-4 text-center"><Button variante="secondary" onClick={() => setMostrar((m) => m + PAGINA)}>Mostrar más</Button></div>}
    </>
  );
}
