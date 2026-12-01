import { useQuery } from '@tanstack/react-query';
import { PASOS } from '@licitaia/shared';
import { ArrowLeft, CheckCircle2, Circle } from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ClasificacionBadge, Proteccion, SelectorClasificacion } from '../components/Clasificacion';
import { DocumentoCard } from '../components/DocumentoCard';
import { TabArchivos } from '../components/TabArchivos';
import { useAuth } from '../lib/auth';
import { ErrorMsg, GroupedList, LargeTitle, ListRow, Segmented, StatusBadge } from '../components/ui';
import { api, type ProcedimientoDetalle } from '../lib/api';

const PASO_ETIQUETA: Record<string, string> = { generales: 'Datos generales', partidas: 'Partidas', requisitos: 'Requisitos', fechas: 'Fechas', portada: 'Portada y calendario' };
const TABS = [
  { id: 'resumen', label: 'Resumen' },
  { id: 'archivos', label: 'Documentos de apoyo' },
  { id: 'documentos', label: 'Documentos' },
] as const;
type Tab = (typeof TABS)[number]['id'];

export function Expediente() {
  const { id } = useParams();
  const nav = useNavigate();
  const { puede } = useAuth();
  const [sp, setSp] = useSearchParams();
  const t = sp.get('tab');
  const tab: Tab = TABS.some((x) => x.id === t) ? (t as Tab) : 'resumen';

  const { data: p, error } = useQuery({ queryKey: ['procedimiento', id], queryFn: () => api<ProcedimientoDetalle>(`/procedimientos/${id}`) });

  if (error) return <ErrorMsg error={error} />;
  if (!p) return <p className="text-muted">Cargando…</p>;
  const estados = p.documentos.map((d) => d.estado);
  const estadoGlobal = estados.length ? (estados.includes('AUTORIZADO') && estados.length === 3 ? 'AUTORIZADO' : estados[estados.length - 1]!) : p.estado;

  return (
    <Proteccion clasificacion={p.clasificacion}>
      <button onClick={() => nav('/solicitudes')} className="mb-4 -ml-1 flex min-h-11 items-center gap-1 text-[15px] text-accent"><ArrowLeft size={18} aria-hidden />Solicitudes de compra</button>
      <div className="flex items-start justify-between gap-4">
        <LargeTitle sub={<span className="flex flex-wrap items-center gap-2">{p.folio}<StatusBadge estado={estadoGlobal} /><ClasificacionBadge valor={p.clasificacion} /></span>}>{p.titulo}</LargeTitle>
        {puede('procedimiento:editar') && <SelectorClasificacion procedimientoId={p.id} valor={p.clasificacion ?? 'RESERVADA'} />}
      </div>
      <div className="mb-6 max-w-full overflow-x-auto"><Segmented opciones={TABS.map((x) => ({ id: x.id, label: x.label }))} valor={tab} onChange={(v) => setSp(v === 'resumen' ? {} : { tab: v })} /></div>

      {tab === 'resumen' && (
        <div className="fade-in space-y-8">
          <section>
            <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-muted">Cuestionario</h2>
            <GroupedList>
              {PASOS.map((k) => (
                <ListRow key={k} onClick={() => nav(`/solicitudes/${p.id}/cuestionario/${k}`)}
                  label={<span className="flex items-center gap-3">{p.pasosCompletos.includes(k) ? <CheckCircle2 size={20} className="text-ok" aria-label="Completo" /> : <Circle size={20} className="text-muted" aria-label="Pendiente" />}{PASO_ETIQUETA[k]}</span>}
                  value={p.pasosCompletos.includes(k) ? 'Editar' : 'Completar'} />
              ))}
            </GroupedList>
          </section>
        </div>
      )}

      {tab === 'archivos' && <TabArchivos procedimientoId={p.id} />}
      {tab === 'documentos' && (
        <div className="fade-in grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(['PORTADA', 'CALENDARIO', 'ANEXO_TECNICO'] as const).map((tipo) => <DocumentoCard key={tipo} tipo={tipo} p={p} />)}
        </div>
      )}
    </Proteccion>
  );
}
