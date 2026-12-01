import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ProcedimientoCreateSchema } from '@licitaia/shared';
import { ArrowLeft, FileText, PencilLine, Plus, Sparkles, Upload, X } from 'lucide-react';
import { useRef, useState, type DragEvent, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ClasificacionBadge } from '../components/Clasificacion';
import { Button, Card, EmptyState, ErrorMsg, Field, GroupedList, Input, LargeTitle, ListRow, StatusBadge } from '../components/ui';
import { api, type ProcedimientoResumen } from '../lib/api';
import { useAuth } from '../lib/auth';
import { estadoVisible } from '../lib/estado';

export function Procedimientos() {
  const { puede } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [sp] = useSearchParams();
  const [abierto, setAbierto] = useState(sp.get('nuevo') === '1' && puede('procedimiento:crear'));
  const [titulo, setTitulo] = useState('');
  const [errorLocal, setErrorLocal] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery({ queryKey: ['procedimientos'], queryFn: () => api<ProcedimientoResumen[]>('/procedimientos') });
  const [archivos, setArchivos] = useState<File[]>([]);
  const [arrastrando, setArrastrando] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const MAX_MB = 25;
  const [errorArchivos, setErrorArchivos] = useState<string | null>(null);

  const agregar = (fs: FileList | null) => {
    const nuevos = [...(fs ?? [])];
    if (input.current) input.current.value = '';
    const malos = nuevos.filter((f) => !/\.pdf$/i.test(f.name) || f.size > MAX_MB * 1024 * 1024);
    setErrorArchivos(malos.length ? `Solo PDF de hasta ${MAX_MB} MB: ${malos.map((f) => f.name).join(', ')}` : null);
    setArchivos((a) => [...a, ...nuevos.filter((f) => !malos.includes(f) && !a.some((x) => x.name === f.name && x.size === f.size))]);
  };
  const soltar = (e: DragEvent) => { e.preventDefault(); setArrastrando(false); agregar(e.dataTransfer.files); };

  const crear = useMutation({
    // Se crea la solicitud y luego se suben los documentos de bases (si los hay). Un archivo que falle no tira la solicitud.
    mutationFn: async ({ titulo: t, modo }: { titulo: string; modo: 'manual' | 'ia' }) => {
      const p = await api<ProcedimientoResumen>('/procedimientos', { body: { titulo: t } });
      let fallaron = 0;
      for (const f of archivos) {
        const fd = new FormData();
        fd.append('archivo', f);
        try { await api(`/procedimientos/${p.id}/archivos`, { body: fd }); } catch { fallaron++; }
      }
      return { p, modo, fallaron };
    },
    onSuccess: ({ p, modo, fallaron }) => {
      qc.invalidateQueries({ queryKey: ['procedimientos'] });
      if (fallaron) nav(`/solicitudes/${p.id}?tab=archivos`); // que vea cuáles documentos no subieron
      else nav(modo === 'ia' ? `/solicitudes/${p.id}/captura-ia` : `/solicitudes/${p.id}/cuestionario/generales`);
    },
  });

  function elegir(modo: 'manual' | 'ia') {
    const v = ProcedimientoCreateSchema.safeParse({ titulo });
    if (!v.success) return setErrorLocal(v.error.issues[0]!.message);
    setErrorLocal(null);
    crear.mutate({ titulo: v.data.titulo, modo });
  }
  const enviar = (e: FormEvent) => { e.preventDefault(); elegir('manual'); };

  const puedeCrear = puede('procedimiento:crear');

  return (
    <>
      {!abierto && (
        <div className="flex items-start justify-between gap-4">
          <LargeTitle sub="Lo que se necesita comprar, con su anexo técnico, portada y calendario">Solicitudes de compra</LargeTitle>
          {puedeCrear && <Button onClick={() => setAbierto(true)}><Plus size={18} aria-hidden />Nueva solicitud</Button>}
        </div>
      )}

      {abierto && (
        <div className="fade-in mx-auto max-w-2xl">
        <button onClick={() => setAbierto(false)} className="mb-4 -ml-1 flex min-h-9 items-center gap-1 text-[14px] text-accent"><ArrowLeft size={16} aria-hidden />Solicitudes de compra</button>
        <LargeTitle sub="Ponle un título, elige cómo empezar y, si ya tienes unas bases, súbelas">Nueva solicitud</LargeTitle>
        <Card className="p-5">
          <form onSubmit={enviar} className="space-y-4" noValidate>
            <Field label="Título de la solicitud" error={errorLocal ?? undefined} hint="Ejemplo: Adquisición de equipo de cómputo 2026">
              <Input autoFocus value={titulo} onChange={(e) => setTitulo(e.target.value)} />
            </Field>
            <ErrorMsg error={crear.error} />
            <p className="text-[13px] font-medium text-ink-2">¿Cómo quieres empezar a capturarla?</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <button type="submit" disabled={crear.isPending} className="flex items-start gap-3 rounded-xl border border-line-strong bg-card p-4 text-left transition hover:border-primary disabled:opacity-50">
                <PencilLine size={20} className="mt-0.5 shrink-0 text-ink-2" aria-hidden />
                <span><span className="block text-[14px] font-semibold">Captura manual</span><span className="text-[13px] text-ink-2">Llenas el formulario paso a paso, con una lista de pendientes que te guía en orden.</span></span>
              </button>
              {puede('ia:importar') && (
                <button type="button" disabled={crear.isPending} onClick={() => elegir('ia')} className="flex items-start gap-3 rounded-xl border border-accent/40 bg-accent-soft p-4 text-left transition hover:border-accent disabled:opacity-50">
                  <Sparkles size={20} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                  <span><span className="block text-[14px] font-semibold text-accent">Captura con IA</span><span className="text-[13px] text-ink-2">Le cuentas qué necesitas y la IA llena el formulario y te pregunta lo que falte. Tú revisas.</span></span>
                </button>
              )}
            </div>

            {puede('archivo:subir') && (
              <div>
                <p className="mb-1 text-[13px] font-medium text-ink-2">Documentos de bases <span className="font-normal text-muted">(opcional)</span></p>
                <div onDragOver={(e) => { e.preventDefault(); setArrastrando(true); }} onDragLeave={() => setArrastrando(false)} onDrop={soltar}
                  className={`flex flex-col items-center gap-2 rounded-xl border-2 border-dashed p-5 text-center transition ${arrastrando ? 'border-accent bg-accent-soft' : 'border-line-strong bg-bg'}`}>
                  <Upload size={20} className="text-muted" aria-hidden />
                  <p className="text-[13px]"><strong>Arrastra PDF aquí</strong> o</p>
                  <input ref={input} type="file" multiple accept="application/pdf,.pdf" className="sr-only" id="bases-pdf" aria-label="Elegir PDF de bases" onChange={(e) => agregar(e.target.files)} />
                  <Button type="button" variante="secondary" disabled={crear.isPending} onClick={() => input.current?.click()}>Elegir archivos</Button>
                  <p className="text-[12px] text-muted">Unas bases parecidas, un oficio o un anexo. La IA los lee y te ayuda a llenar el formulario.</p>
                </div>
                {errorArchivos && <p role="alert" className="mt-2 text-[13px] text-err">{errorArchivos}</p>}
                {archivos.length > 0 && (
                  <ul className="mt-2 divide-y divide-sep rounded-lg border border-sep bg-card">
                    {archivos.map((f) => (
                      <li key={`${f.name}-${f.size}`} className="flex items-center gap-2 px-3 py-2 text-[13px]">
                        <FileText size={16} className="shrink-0 text-muted" aria-hidden />
                        <span className="min-w-0 flex-1 truncate">{f.name}</span>
                        <span className="tabular text-[12px] text-muted">{(f.size / 1048576).toFixed(1)} MB</span>
                        <button type="button" disabled={crear.isPending} onClick={() => setArchivos((a) => a.filter((x) => x !== f))} aria-label={`Quitar ${f.name}`} className="grid size-7 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-ink"><X size={14} aria-hidden /></button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {crear.isPending && <p role="status" className="text-[13px] text-muted">{archivos.length ? 'Creando la solicitud y subiendo los documentos…' : 'Creando la solicitud…'}</p>}
          </form>
        </Card>
        </div>
      )}

      {!abierto && <ErrorMsg error={error} />}
      {!abierto && isLoading && <p className="text-muted">Cargando…</p>}
      {!abierto && data && data.length === 0 && (
        <Card><EmptyState titulo="Aún no hay solicitudes de compra" texto={puedeCrear ? 'Crea el primero y el asistente te guiará paso a paso.' : 'El área requirente creará el primero.'} /></Card>
      )}
      {!abierto && data && data.length > 0 && (
        <GroupedList>
          {data.map((p) => (
            <ListRow key={p.id} onClick={() => nav(`/solicitudes/${p.id}`)}
              label={<span><span className="block font-semibold">{p.titulo}</span><span className="text-[13px] text-muted">{p.folio}</span></span>}
              value={<span className="flex items-center gap-2"><ClasificacionBadge valor={p.clasificacion} /><StatusBadge estado={estadoVisible(p)} /></span>} />
          ))}
        </GroupedList>
      )}
    </>
  );
}
