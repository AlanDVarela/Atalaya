import { useQuery } from '@tanstack/react-query';
import { PASOS } from '@licitaia/shared';
import { ArrowLeft, Bot, CheckCircle2, Circle } from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { DocumentoCard } from '../components/DocumentoCard';
import { TabArchivos } from '../components/TabArchivos';
import { useAuth } from '../lib/auth';
import { Button, Card, ErrorMsg, GroupedList, LargeTitle, ListRow, Segmented, StatusBadge } from '../components/ui';
import { api, type Alerta, type ProcedimientoDetalle } from '../lib/api';

const PASO_ETIQUETA: Record<string, string> = { generales: 'Datos generales', partidas: 'Partidas', requisitos: 'Requisitos', fechas: 'Fechas', portada: 'Portada y calendario' };
const TABS = [
  { id: 'resumen', label: 'Resumen' },
  { id: 'archivos', label: 'Bases de referencia' },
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
  const { data: alertas } = useQuery({ queryKey: ['alertas', id, p?.pasosCompletos.length], queryFn: () => api<Alerta[]>(`/procedimientos/${id}/alertas`), enabled: !!p });

  if (error) return <ErrorMsg error={error} />;
  if (!p) return <p className="text-muted">Cargando…</p>;
  const completo = p.pasosCompletos.length === PASOS.length;
  const estados = p.documentos.map((d) => d.estado);
  const estadoGlobal = estados.length ? (estados.includes('AUTORIZADO') && estados.length === 3 ? 'AUTORIZADO' : estados[estados.length - 1]!) : p.estado;

  return (
    <>
      <button onClick={() => nav('/solicitudes')} className="mb-4 -ml-1 flex min-h-11 items-center gap-1 text-[15px] text-accent"><ArrowLeft size={18} aria-hidden />Solicitudes de compra</button>
      <div className="flex items-start justify-between gap-4">
        <LargeTitle sub={<span className="flex items-center gap-2">{p.folio}<StatusBadge estado={estadoGlobal} /></span>}>{p.titulo}</LargeTitle>
        {puede('ia:usar') && <Button variante="secondary" onClick={() => nav(`/asistente?solicitud=${p.id}`)}><Bot size={16} aria-hidden />Preguntar al asistente</Button>}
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
          <section>
            <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-muted">Alertas</h2>
            {!alertas?.length ? (
              <Card className="p-5 text-[15px] text-muted">{completo ? 'Sin alertas. El expediente está listo para generar el anexo técnico.' : 'Completa el cuestionario para ver las alertas.'}</Card>
            ) : (
              <GroupedList>
                {alertas.map((a) => (
                  <ListRow key={a.reglaId} onClick={a.paso ? () => nav(`/solicitudes/${p.id}/cuestionario/${a.paso}`) : undefined}
                    label={<span><span className="block">{a.mensaje}</span>{a.fundamento && <span className="text-[12px] text-muted">{a.fundamento}</span>}</span>}
                    value={<span className="flex items-center gap-2"><StatusBadge estado={a.severidad} />{a.paso && <span className="text-[13px] text-accent">Corregir</span>}</span>} />
                ))}
              </GroupedList>
            )}
          </section>
        </div>
      )}

      {tab === 'archivos' && <TabArchivos procedimientoId={p.id} />}
      {tab === 'documentos' && (
        <div className="fade-in space-y-6">
          {(['PORTADA', 'CALENDARIO', 'ANEXO_TECNICO'] as const).map((tipo) => <DocumentoCard key={tipo} tipo={tipo} p={p} />)}
        </div>
      )}
    </>
  );
}
