import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Bot, CornerDownLeft, FileText, History, Loader2, ScanText, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { VisorPaginas } from '../components/VisorPaginas';
import { Button, Card, ErrorMsg, LargeTitle, Select } from '../components/ui';
import { ApiError, api, type FuenteRag, type MensajeRag, type ProcedimientoResumen, type RespuestaRag } from '../lib/api';
import { useAuth } from '../lib/auth';

const AVISO = 'Responde solo con datos de Atalaya de tu dependencia. Respuesta orientativa generada con IA: no sustituye la revisión de Derecho ni de la persona competente.';
const SUGERENCIAS = [
  '¿Qué procedimientos hay y en qué estado están?',
  '¿Qué documentos están en revisión y en qué etapa?',
  '¿Qué alertas tienen mis procedimientos?',
  '¿Quién aprobó el anexo técnico y cuándo?',
  '¿Cuál es el calendario del procedimiento de cómputo?',
  '¿Qué garantías se piden en las partidas?',
  '¿Cómo genero la portada y el calendario?',
  '¿Cómo importo los datos de un PDF a la captura?',
];
const CITA = /(\[F\d+\])/g;
const ES_CITA = /^\[F(\d+)\]$/;
const ETIQUETA: Record<string, string> = { GENERAL: 'Resumen general', RESUMEN: 'Estado del procedimiento', DATOS: 'Datos capturados', ARCHIVO: 'Archivo PDF', HISTORIAL: 'Historial', AYUDA: 'Ayuda de Atalaya' };
const ICONO = { GENERAL: FileText, RESUMEN: FileText, DATOS: FileText, ARCHIVO: ScanText, HISTORIAL: History, AYUDA: BookOpen } as const;

export function AsistenteGeneral() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const { puede } = useAuth();
  const [texto, setTexto] = useState('');
  const [alcance, setAlcance] = useState('');
  const [pendiente, setPendiente] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [visor, setVisor] = useState<{ archivoId: string; pagina: number } | null>(null);
  const [ultimaConsulta, setUltimaConsulta] = useState<number | null>(null);
  const fin = useRef<HTMLDivElement>(null);

  const historial = useQuery({ queryKey: ['rag-mensajes'], queryFn: () => api<MensajeRag[]>('/ia/asistente/mensajes') });
  const procs = useQuery({ queryKey: ['procedimientos'], queryFn: () => api<ProcedimientoResumen[]>('/procedimientos'), enabled: puede('procedimiento:ver') });
  useEffect(() => { fin.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [historial.data?.length, pendiente, error]);

  const preguntar = useMutation({
    mutationFn: (mensaje: string) => api<RespuestaRag>('/ia/asistente', { body: { mensaje, procedimientoId: alcance || undefined } }),
    onMutate: (m) => { setError(null); setPendiente(m); },
    onSuccess: async (r) => { setUltimaConsulta(r.consultados); await qc.invalidateQueries({ queryKey: ['rag-mensajes'] }); setPendiente(null); },
    onError: (e) => { setPendiente(null); setError(e as ApiError); },
  });
  const limpiar = useMutation({ mutationFn: () => api('/ia/asistente/mensajes', { method: 'DELETE' }), onSuccess: () => { setUltimaConsulta(null); return qc.invalidateQueries({ queryKey: ['rag-mensajes'] }); } });

  function enviar(e?: FormEvent) {
    e?.preventDefault();
    const t = texto.trim();
    if (!t || preguntar.isPending) return;
    setTexto('');
    preguntar.mutate(t);
  }

  const abrir = (f: FuenteRag) => {
    if (f.fuente === 'ARCHIVO' && f.archivoId) setVisor({ archivoId: f.archivoId, pagina: f.pagina ?? 1 });
    else if (f.fuente === 'AYUDA') nav('/guia');
    else if (f.procedimientoId) nav(`/procedimientos/${f.procedimientoId}${f.fuente === 'DATOS' ? '' : ''}`);
  };

  const mensajes = historial.data ?? [];
  const topeAlcanzado = error?.codigo === 'IA_TOPE';

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <LargeTitle sub="Pregunta sobre cualquier dato de tu dependencia en Atalaya, o sobre cómo usarla">Asistente</LargeTitle>
        <div className="flex items-center gap-2">
          {(procs.data?.length ?? 0) > 0 && (
            <Select aria-label="Limitar la búsqueda a un procedimiento" className="!w-72" value={alcance} onChange={(e) => setAlcance(e.target.value)}>
              <option value="">Todos los procedimientos</option>
              {procs.data!.map((p) => <option key={p.id} value={p.id}>{p.folio} · {p.titulo.slice(0, 40)}</option>)}
            </Select>
          )}
          <Button variante="secondary" disabled={!mensajes.length || limpiar.isPending} onClick={() => limpiar.mutate()}><Trash2 size={14} aria-hidden />Nueva conversación</Button>
        </div>
      </div>

      <Card className="flex min-h-[520px] flex-col">
        <div className="flex-1 space-y-4 overflow-y-auto p-5" aria-live="polite">
          {mensajes.length === 0 && !pendiente && (
            <div className="mx-auto max-w-xl py-6 text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary text-white"><Bot size={22} aria-hidden /></span>
              <h2 className="mt-3 text-[17px] font-semibold">¿Qué quieres saber?</h2>
              <p className="mt-1 text-[13px] text-muted">Busco en los procedimientos, documentos, archivos e historial de tu dependencia y te contesto citando de dónde sale cada dato. Si no lo encuentro, te lo digo.</p>
            </div>
          )}
          {mensajes.map((m) => <Burbuja key={m.id} m={m} onFuente={abrir} />)}
          {pendiente && (
            <>
              <div className="ml-auto max-w-[80%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-[14px] text-white">{pendiente}</div>
              <div className="flex items-center gap-2 text-[13px] text-muted"><Loader2 size={14} className="animate-spin" aria-hidden />Buscando en Atalaya…</div>
            </>
          )}
          {error && <p role="alert" className="rounded-xl border border-err/30 bg-err/10 p-4 text-[13px] text-err">{error.message}</p>}
          <div ref={fin} />
        </div>

        <div className="border-t border-sep p-4">
          <div className="mb-3 flex flex-wrap gap-1.5" aria-label="Preguntas sugeridas">
            {SUGERENCIAS.map((s) => (
              <button key={s} disabled={preguntar.isPending || topeAlcanzado} onClick={() => preguntar.mutate(s)}
                className="rounded-full border border-line-strong bg-card px-3 py-1.5 text-left text-[12px] leading-tight transition hover:bg-surface-2 disabled:opacity-40">{s}</button>
            ))}
          </div>
          <form onSubmit={enviar} className="flex items-end gap-2">
            <label className="sr-only" htmlFor="pregunta-general">Tu pregunta</label>
            <textarea id="pregunta-general" rows={2} maxLength={1000} value={texto} disabled={topeAlcanzado} onChange={(e) => setTexto(e.target.value)}
              placeholder={topeAlcanzado ? 'Límite de uso alcanzado' : 'Escribe tu pregunta…'}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } }}
              className="min-h-10 flex-1 resize-none rounded-lg border border-line-strong bg-card px-3 py-2 text-[14px] outline-none focus:border-accent focus:ring-4 focus:ring-accent/25 disabled:opacity-50" />
            <Button type="submit" disabled={!texto.trim() || preguntar.isPending || topeAlcanzado} aria-label="Enviar pregunta"><CornerDownLeft size={16} aria-hidden /></Button>
          </form>
          <p className="mt-2 text-[11px] leading-snug text-muted">{AVISO}{ultimaConsulta != null && <> · Última consulta: {ultimaConsulta} fragmentos revisados.</>}</p>
        </div>
      </Card>
      <ErrorMsg error={historial.error} />
      <VisorPaginas archivoId={visor?.archivoId ?? null} pagina={visor?.pagina} onClose={() => setVisor(null)} />
    </>
  );
}

function Burbuja({ m, onFuente }: { m: MensajeRag; onFuente: (f: FuenteRag) => void }) {
  if (m.rol === 'user') return <div className="ml-auto max-w-[80%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-[14px] text-white">{m.contenido}</div>;
  const porN = new Map(m.fuentes.map((f) => [f.n, f]));
  return (
    <div className="max-w-[92%]">
      <div className="whitespace-pre-wrap rounded-2xl rounded-bl-md bg-surface-2 px-4 py-3 text-[14px] leading-relaxed">
        {m.contenido.split(CITA).map((t, i) => {
          const c = ES_CITA.exec(t);
          const f = c ? porN.get(Number(c[1])) : undefined;
          return f ? (
            <button key={i} onClick={() => onFuente(f)} title={f.titulo} className="mx-0.5 rounded bg-accent-soft px-1 text-[12px] font-medium text-accent hover:underline">{t}</button>
          ) : (
            <span key={i}>{t}</span>
          );
        })}
      </div>
      {m.fuentes.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Fuentes">
          {m.fuentes.map((f) => {
            const Icono = ICONO[f.fuente] ?? FileText;
            return (
              <button key={f.n} onClick={() => onFuente(f)} className="flex max-w-full items-center gap-1.5 rounded-lg border border-sep bg-card px-2.5 py-1.5 text-left text-[12px] transition hover:bg-surface-2">
                <Icono size={13} className="shrink-0 text-muted" aria-hidden />
                <span className="min-w-0"><span className="block truncate font-medium">{f.titulo}</span><span className="block text-[11px] text-muted">{ETIQUETA[f.fuente] ?? f.fuente}</span></span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
