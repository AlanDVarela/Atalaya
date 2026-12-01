import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowUp, Check, Circle, Loader2, SquarePen, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Markdown } from '../components/chat/Markdown';
import { BurbujaAsistente, BurbujaUsuario, Escribiendo } from '../components/chat/piezas';
import { Button, Card, ErrorMsg } from '../components/ui';
import { api, type EstadoEntrevista, type ItemCaptura, type ProcedimientoDetalle } from '../lib/api';

const PASO: Record<string, string> = { generales: 'Datos generales', partidas: 'Partidas', requisitos: 'Requisitos', fechas: 'Fechas', portada: 'Portada y calendario' };
const SALUDO = 'Cuéntame con tus palabras qué necesitas contratar: qué es, cuánto, para qué y para cuándo. Yo voy llenando el formulario y te pregunto lo que falte, una cosa a la vez. Tú lo revisas y lo guardas al final.';
const EJEMPLO = 'Necesito 20 laptops con 16 GB de RAM y 512 GB de disco, para renovar el equipo del área de sistemas. Entrega en 30 días.';

/** «Captura con IA»: entrevista guiada. La IA propone los datos del formulario y pregunta lo que falta; nada se guarda sin revisión. */
export function CapturaIA() {
  const { id } = useParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [texto, setTexto] = useState('');
  const [pendiente, setPendiente] = useState<string | null>(null);
  const fin = useRef<HTMLDivElement>(null);

  const proc = useQuery({ queryKey: ['procedimiento', id], queryFn: () => api<ProcedimientoDetalle>(`/procedimientos/${id}`) });
  const est = useQuery({ queryKey: ['entrevista', id], queryFn: () => api<EstadoEntrevista>(`/procedimientos/${id}/ia/entrevista`) });
  const refrescar = async () => { await Promise.all([qc.invalidateQueries({ queryKey: ['entrevista', id] }), qc.invalidateQueries({ queryKey: ['procedimiento', id] })]); };

  const enviar = useMutation({
    mutationFn: (mensaje: string) => api(`/procedimientos/${id}/ia/entrevista`, { body: { mensaje } }),
    onMutate: (m) => setPendiente(m),
    onSuccess: refrescar,
    onError: (_e, m) => setTexto((t) => t || m), // el mensaje vuelve a la caja para reintentar
    onSettled: () => setPendiente(null),
  });
  const reiniciar = useMutation({ mutationFn: () => api(`/procedimientos/${id}/ia/entrevista`, { method: 'DELETE' }), onSuccess: refrescar });

  const mensajes = est.data?.mensajes ?? [];
  const checklist = est.data?.checklist ?? [];
  const hechos = checklist.filter((i) => i.hecho).length;
  const siguiente = checklist.find((i) => !i.hecho);
  useEffect(() => { fin.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [mensajes.length, pendiente]);

  function mandar(e?: FormEvent) {
    e?.preventDefault();
    const t = texto.trim();
    if (t.length < 2 || enviar.isPending) return;
    setTexto('');
    enviar.mutate(t);
  }

  const porPaso = checklist.reduce<[string, ItemCaptura[]][]>((acc, i) => { const g = acc.find(([p]) => p === i.paso); if (g) g[1].push(i); else acc.push([i.paso, [i]]); return acc; }, []);
  return (
    <div className="mx-auto max-w-5xl">
      <button onClick={() => nav(`/solicitudes/${id}`)} className="mb-3 -ml-1 flex min-h-9 items-center gap-1 text-[14px] text-accent"><ArrowLeft size={16} aria-hidden />{proc.data?.folio ?? 'Solicitud'}</button>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em]">Captura con IA</h1>
          <p className="mt-1 text-[14px] text-muted">{proc.data?.titulo}</p>
        </div>
        <div className="flex gap-2">
          <Button variante="secondary" disabled={!mensajes.length || reiniciar.isPending || enviar.isPending} onClick={() => reiniciar.mutate()} title="Borra la conversación y lo que la IA propuso"><SquarePen size={14} aria-hidden />Empezar de nuevo</Button>
          <Button onClick={() => nav(`/solicitudes/${id}/cuestionario/generales`)}>Revisar en el formulario</Button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-label="Conversación" className="flex h-[calc(100dvh-260px)] min-h-[420px] flex-col rounded-xl border border-sep bg-card shadow-card">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4" role="log" aria-live="polite" aria-busy={!!pendiente}>
            <BurbujaAsistente>{SALUDO}{est.data && est.data.documentos.listos > 0 && ` Ya tengo ${est.data.documentos.listos === 1 ? 'tu documento de apoyo' : `tus ${est.data.documentos.listos} documentos de apoyo`}: puedo sacar datos de ${est.data.documentos.listos === 1 ? 'él' : 'ellos'}.`}{est.data && est.data.documentos.procesando > 0 && ' Aún estoy leyendo tus documentos de apoyo; en unos segundos los puedo usar.'}</BurbujaAsistente>
            {mensajes.map((m) => (m.rol === 'user' ? <BurbujaUsuario key={m.id} texto={m.contenido} fecha={m.creadoEn} /> : <BurbujaAsistente key={m.id} copiable={m.contenido}><Markdown texto={m.contenido} /></BurbujaAsistente>))}
            {pendiente && <><BurbujaUsuario texto={pendiente} /><Escribiendo /></>}
            {!mensajes.length && !pendiente && (
              <button type="button" onClick={() => setTexto(EJEMPLO)} className="text-[12px] text-accent underline">Usar un ejemplo</button>
            )}
            <div ref={fin} />
          </div>
          <form onSubmit={mandar} className="border-t border-sep p-3">
            <ErrorMsg error={enviar.error ?? est.error} />
            <div className="flex items-end gap-2 rounded-2xl border border-line-strong bg-bg p-1.5 transition focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/20">
              <label className="sr-only" htmlFor="mensaje-captura">Tu mensaje</label>
              <textarea id="mensaje-captura" rows={2} maxLength={2000} value={texto} onChange={(e) => setTexto(e.target.value)} disabled={enviar.isPending}
                placeholder={siguiente ? `Responde o cuéntame más… (falta: ${siguiente.etiqueta.toLowerCase()})` : 'Cuéntame qué necesitas contratar…'}
                onKeyDown={(e) => { if (e.nativeEvent.isComposing) return; if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); mandar(); } }}
                className="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-3 py-2 text-[14px] outline-none placeholder:text-muted disabled:opacity-50" />
              <button type="submit" disabled={texto.trim().length < 2 || enviar.isPending} aria-label="Enviar" title="Enviar (Enter)"
                className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-white transition hover:bg-primary-hover disabled:bg-line-strong">
                {enviar.isPending ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <ArrowUp size={16} aria-hidden />}
              </button>
            </div>
            <p className="mt-2 text-center text-[11px] text-muted">La IA solo propone. Nada se guarda hasta que revises el formulario y pulses Guardar.</p>
          </form>
        </section>

        <aside aria-label="Lo que llevo entendido" className="lg:sticky lg:top-24 lg:self-start">
          <Card className="p-4">
            <div className="mb-1 flex items-center gap-2"><Sparkles size={15} className="text-accent" aria-hidden /><h2 className="text-[15px] font-semibold">Lo que llevo</h2></div>
            <p className="tabular mb-3 text-[12px] text-muted">{hechos} de {checklist.length} datos</p>
            <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-ok transition-all" style={{ width: `${checklist.length ? (hechos / checklist.length) * 100 : 0}%` }} /></div>
            <div className="max-h-[52vh] space-y-4 overflow-y-auto pr-1">
              {porPaso.map(([paso, items]) => (
                <div key={paso}>
                  <h3 className="mb-1 text-[12px] font-semibold uppercase tracking-wide text-muted">{PASO[paso] ?? paso}</h3>
                  <ul className="space-y-1">
                    {items.map((i) => (
                      <li key={i.id} className={`flex items-start gap-2 text-[13px] ${i.hecho ? 'text-ink-2' : i.id === siguiente?.id ? 'font-semibold text-ink' : 'text-muted'}`}>
                        {i.hecho ? <Check size={14} className="mt-0.5 shrink-0 text-ok" aria-label="Listo" /> : <Circle size={14} className={`mt-0.5 shrink-0 ${i.id === siguiente?.id ? 'text-accent' : ''}`} aria-label="Pendiente" />}
                        <span>{i.etiqueta}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
