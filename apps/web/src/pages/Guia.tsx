import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Bot, Check, ClipboardList, FileText, Pause, Play, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Card, LargeTitle } from '../components/ui';
import { api, type ProcedimientoResumen } from '../lib/api';
import { ROL_ETIQUETA, useAuth } from '../lib/auth';

/* ---------- Mini-pantallas animadas (una por paso). Se vuelven a montar al cambiar de paso, así la animación reinicia. ---------- */

const Ventana = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <div className="overflow-hidden rounded-xl border border-sep bg-card shadow-card-hover">
    <div className="flex items-center gap-1.5 border-b border-sep bg-surface-2 px-3 py-2">
      <span className="size-2.5 rounded-full bg-line-strong" /><span className="size-2.5 rounded-full bg-line-strong" /><span className="size-2.5 rounded-full bg-line-strong" />
      <span className="ml-2 text-[11px] text-muted">{titulo}</span>
    </div>
    <div className="space-y-3 p-5">{children}</div>
  </div>
);
const Campo = ({ etiqueta, valor, d, w = '100%' }: { etiqueta: string; valor: string; d: string; w?: string }) => (
  <div>
    <div className="mb-1 text-[11px] font-medium text-muted">{etiqueta}</div>
    <div className="rounded-lg border border-line-strong bg-bg px-3 py-2 text-[13px]"><div className="g-escribe" style={{ ['--d' as string]: d, ['--w' as string]: w }}>{valor}</div></div>
  </div>
);

function MaquetaSolicitud() {
  return (
    <Ventana titulo="Solicitudes de compra">
      <div className="g-sube flex items-center justify-between" style={{ ['--d' as string]: '0s' }}>
        <span className="text-[15px] font-semibold">Solicitudes de compra</span>
        <span className="g-pulso rounded-lg bg-primary px-3 py-1.5 text-[12px] font-medium text-white">Nueva solicitud</span>
      </div>
      <Campo etiqueta="Título de la solicitud" valor="Adquisición de equipo de cómputo 2026" d="0.5s" />
      <div className="g-sube flex items-center justify-between rounded-lg border border-sep px-3 py-2.5" style={{ ['--d' as string]: '1.8s' }}>
        <span><span className="block text-[13px] font-semibold">Adquisición de equipo de cómputo 2026</span><span className="text-[11px] text-muted">LPL-007/2026</span></span>
        <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] font-medium text-ink-2">Borrador</span>
      </div>
    </Ventana>
  );
}
function MaquetaCaptura() {
  return (
    <Ventana titulo="Captura, Partidas">
      <Campo etiqueta="Descripción" valor="Laptop de 16 GB de RAM" d="0.2s" w="80%" />
      <div className="g-sube" style={{ ['--d' as string]: '1.4s' }}>
        <div className="mb-1 text-[11px] font-medium text-muted">Cantidad</div>
        <div className="rounded-lg border border-err bg-err/5 px-3 py-2 text-[13px]">0</div>
        <div className="mt-1 text-[12px] text-err">La cantidad debe ser mayor a 0</div>
      </div>
      <div className="g-sube flex items-center justify-between rounded-lg bg-surface-2 px-3 py-2 text-[12px] text-ink-2" style={{ ['--d' as string]: '2.4s' }}>
        <span>Borrador guardado, 11:42</span><span className="text-warn">Falta 1 dato para completar este paso</span>
      </div>
    </Ventana>
  );
}
function MaquetaDocumentos() {
  const docs = ['Portada', 'Calendario', 'Anexo técnico'];
  return (
    <Ventana titulo="Documentos">
      {docs.map((n, i) => (
        <div key={n} className="g-sube flex items-center gap-3 rounded-lg border border-sep px-3 py-2.5" style={{ ['--d' as string]: `${i * 0.7}s` }}>
          <span className="grid size-8 place-items-center rounded-lg bg-surface-2 text-muted"><FileText size={16} aria-hidden /></span>
          <span className="flex-1"><span className="block text-[13px] font-semibold">{n}</span><span className="text-[11px] text-muted">Marca BORRADOR, Word y PDF</span></span>
          <span className="g-sube grid size-6 place-items-center rounded-full bg-ok text-white" style={{ ['--d' as string]: `${i * 0.7 + 0.5}s` }}><Check size={13} strokeWidth={3} aria-label="Generado" /></span>
        </div>
      ))}
    </Ventana>
  );
}
function MaquetaAsistente() {
  return (
    <Ventana titulo="Asistente">
      <div className="g-sube ml-auto w-fit max-w-[85%] rounded-2xl bg-primary px-3.5 py-2 text-[13px] text-white" style={{ ['--d' as string]: '0.1s' }}>¿Cuál es el calendario de la compra de cómputo?</div>
      <div className="g-sube w-fit max-w-[90%] rounded-2xl bg-surface-2 px-3.5 py-2.5 text-[13px] leading-relaxed" style={{ ['--d' as string]: '1.1s' }}>
        La junta de aclaraciones es el <strong>23 de noviembre</strong> y la apertura el <strong>25 de noviembre</strong>. <span className="rounded bg-accent-soft px-1 text-[11px] font-medium text-accent">LPL-007, Calendario</span>
      </div>
    </Ventana>
  );
}

const PASOS: { icono: ReactNode; titulo: string; texto: ReactNode; maqueta: ReactNode }[] = [
  { icono: <ClipboardList size={18} />, titulo: 'Crea la solicitud de compra', maqueta: <MaquetaSolicitud />,
    texto: <>En <Link to="/solicitudes" className="text-accent underline">Solicitudes de compra</Link> pulsa <strong>Nueva solicitud</strong> y ponle un título. Elige <strong>Captura con IA</strong> (conversas y ella llena el formulario) o <strong>Captura manual</strong>. Si ya tienes unas bases en PDF, súbelas en <strong>Documentos de apoyo</strong> y la IA las lee.</> },
  { icono: <ShieldCheck size={18} />, titulo: 'Captura con revisión en tiempo real', maqueta: <MaquetaCaptura />,
    texto: <>Son 5 pasos. Cada campo te avisa <strong>al instante</strong> si algo está mal, y lo que escribes se guarda solo como <strong>borrador</strong>: puedes dejarlo a medias y seguir otro día.</> },
  { icono: <FileText size={18} />, titulo: 'Genera Portada, Calendario y Anexo técnico', maqueta: <MaquetaDocumentos />,
    texto: <>Con los datos capturados una sola vez, Atalaya arma los tres documentos en el formato estándar, con marca BORRADOR. Descárgalos en Word o PDF.</> },
  { icono: <Bot size={18} />, titulo: 'Pregunta al asistente', maqueta: <MaquetaAsistente />,
    texto: <>El <Link to="/asistente" className="text-accent underline">Asistente</Link> responde sobre tus solicitudes y documentos, y <strong>cita de dónde sale cada dato</strong>. Es el botón de abajo a la derecha: sabe en qué pantalla estás y, dentro de una solicitud, responde sobre ella.</> },
];

const ESCENARIOS: { folio: string; que: string }[] = [
  { folio: 'LPL-001', que: 'Ya capturada, con Portada, Calendario y Anexo generados. Ábrela y mira los documentos.' },
  { folio: 'LPL-002', que: 'Servicio completamente capturado, sin documentos. Entra a «Documentos» y genera los tres.' },
  { folio: 'LPL-003', que: 'Le falta solo el paso 5. Completa «Portada y calendario» y genera los documentos.' },
  { folio: 'LPL-004', que: 'Captura a medias. Continúa con «Partidas» y prueba las plantillas de especificaciones.' },
  { folio: 'LPL-005', que: 'Vacía, con unas bases de ejemplo cargadas. En «Documentos de apoyo» pulsa «Importar a la captura».' },
  { folio: 'LPL-006', que: 'Igual que la anterior, con unas bases de servicios (memorándum y experiencia).' },
];

const DURACION = 5000;

export function Guia() {
  const { usuario } = useAuth();
  const [activo, setActivo] = useState(0);
  const [pausa, setPausa] = useState(false);
  const { data: procs } = useQuery({ queryKey: ['procedimientos'], queryFn: () => api<ProcedimientoResumen[]>('/procedimientos'), retry: false });
  const por = (folio: string) => procs?.find((p) => p.folio.startsWith(folio));

  // El recorrido avanza solo cada 5 s; se detiene al pausarlo o al elegir un paso.
  useEffect(() => {
    if (pausa) return;
    const t = setTimeout(() => setActivo((a) => (a + 1) % PASOS.length), DURACION);
    return () => clearTimeout(t);
  }, [activo, pausa]);

  const paso = PASOS[activo]!;
  return (
    <>
      <LargeTitle sub="Cómo preparar el Anexo técnico, la Portada y el Calendario de una compra, y qué hace la IA">Ayuda</LargeTitle>

      <section className="hero mb-8 rounded-[20px] p-6 md:p-8">
        <p className="max-w-2xl text-[15px] leading-relaxed text-hero-muted">
          Una dependencia que quiere comprar algo debe publicar unas bases con reglas, fechas y formatos estrictos. Atalaya <strong className="text-hero-text">arma esos documentos con datos que capturas una sola vez</strong> y te avisa de errores mientras escribes.
          Todo sale como <em>borrador</em>: lo aprueban personas, y la IA solo ayuda a leer y a precargar.
          {usuario && <> Hoy entraste como <strong className="text-hero-text">{ROL_ETIQUETA[usuario.rol] ?? usuario.rol}</strong>.</>}
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-10" onMouseEnter={() => setPausa(true)} onMouseLeave={() => setPausa(false)}>
        <ol className="space-y-2" aria-label="Pasos">
          {PASOS.map((p, i) => {
            const on = i === activo;
            return (
              <li key={p.titulo}>
                <button onClick={() => setActivo(i)} aria-current={on ? 'step' : undefined}
                  className={`relative w-full overflow-hidden rounded-xl border p-4 text-left transition ${on ? 'border-line-strong bg-card shadow-card' : 'border-transparent hover:bg-card/60'}`}>
                  <span className="flex items-center gap-3">
                    <span className={`grid size-9 shrink-0 place-items-center rounded-full text-[14px] font-semibold transition ${on ? 'bg-primary text-white' : 'border border-line-strong text-ink-2'}`}>{i < activo ? <Check size={16} aria-label="Visto" /> : i + 1}</span>
                    <span className="flex items-center gap-2 text-[16px] font-semibold tracking-[-0.01em]"><span className="text-ink-2" aria-hidden>{p.icono}</span>{p.titulo}</span>
                  </span>
                  {on && <span className="fade-in mt-2 block pl-12 text-[14px] leading-relaxed text-ink-2">{p.texto}</span>}
                  {on && !pausa && <span key={`${activo}-b`} className="g-barra absolute inset-x-0 bottom-0 h-0.5 bg-primary" aria-hidden />}
                </button>
              </li>
            );
          })}
          <li>
            <button onClick={() => setPausa((x) => !x)} className="ml-1 mt-1 inline-flex items-center gap-1.5 text-[12px] text-muted hover:text-ink">
              {pausa ? <Play size={12} aria-hidden /> : <Pause size={12} aria-hidden />}{pausa ? 'Reanudar recorrido' : 'Pausar recorrido'}
            </button>
          </li>
        </ol>
        <div key={activo} className="lg:sticky lg:top-24 lg:self-start" aria-live="polite">{paso.maqueta}</div>
      </div>

      <h2 className="mb-3 mt-12 text-[18px] font-semibold tracking-[-0.01em]">Pruébala con los datos de demostración</h2>
      <p className="mb-4 max-w-3xl text-[14px] text-ink-2">Hay seis solicitudes listas, cada una en una etapa distinta. Contraseña de los usuarios demo: <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[12px]">Licita2026!Dev</code> (o la de tu <code className="font-mono text-[12px]">.env</code>); correos: <code className="font-mono text-[12px]">requirente@</code>, <code className="font-mono text-[12px]">tecnico@</code> y <code className="font-mono text-[12px]">admin@demo.local</code>.</p>
      <div className="grid gap-3 md:grid-cols-2">
        {ESCENARIOS.map((e, i) => {
          const p = por(e.folio);
          return (
            <div key={e.folio} className="fade-in" style={{ animationDelay: `${i * 60}ms` }}>
            <Card className="flex h-full flex-col gap-2 p-5">
              <div><div className="font-mono text-[12px] text-muted">{e.folio}/2026</div><div className="text-[15px] font-semibold leading-snug">{p?.titulo ?? '—'}</div></div>
              <p className="flex-1 text-[13px] leading-relaxed text-ink-2">{e.que}</p>
              {p && <Link to={`/solicitudes/${p.id}`} className="inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:underline">Abrir <ArrowRight size={14} aria-hidden /></Link>}
            </Card>
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-[12px] text-muted">Si no ves una solicitud, tu rol no tiene acceso a ellas (por ejemplo el Administrador). Para dejar la demostración como al inicio: <code className="font-mono">npm run demo:reiniciar</code>.</p>
    </>
  );
}
