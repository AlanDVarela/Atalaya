import { ROLES } from '@licitaia/shared';
import { Bot, ClipboardList, FileText, Lock, PencilLine, ShieldCheck, Sparkles, Stamp, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { LargeTitle } from '../components/ui';
import { ROL_ETIQUETA, useAuth } from '../lib/auth';
import { ROL_DESCRIPCION } from '../lib/permisos-info';

/** Aparece suavemente (sube y se desvanece) cuando entra en pantalla. Sin IntersectionObserver, se muestra de una vez. */
function Revela({ children, d = 0, className = '' }: { children: ReactNode; d?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visto, setVisto] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setVisto(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { setVisto(true); io.disconnect(); } }, { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className={`revela ${visto ? 'visto' : ''} ${className}`} style={{ ['--d' as string]: `${d}s` } as CSSProperties}>{children}</div>;
}

/** Una captura se convierte en tres documentos que viajan hasta quedar autorizados. Se repite sola, sin tocar nada. */
function FlujoAtalaya() {
  const camino = (_id: string, d: string, retraso: number) => (
    <>
      <path d={d} pathLength={1} className="a-linea" style={{ ['--d' as string]: `${retraso}s` } as CSSProperties} fill="none" stroke="var(--hero-muted)" strokeWidth="1.4" />
      <circle r="4" fill="var(--accent)" className="a-punto" style={{ offsetPath: `path('${d}')`, ['--d' as string]: `${retraso + 0.5}s` } as CSSProperties} />
    </>
  );
  const docs = [{ y: 20, t: 'Portada' }, { y: 105, t: 'Calendario' }, { y: 190, t: 'Anexo técnico' }];
  return (
    <svg viewBox="0 0 560 290" role="img" aria-label="Una captura se convierte en portada, calendario y anexo técnico, que pasan por revisión hasta quedar autorizados" className="h-auto w-full">
      {/* formulario */}
      <g>
        <rect x="14" y="50" width="124" height="190" rx="2" fill="var(--glass)" stroke="var(--glass-line)" />
        <text x="26" y="74" fontSize="11" fontWeight="600" fill="var(--hero-text)">Captura</text>
        {[0, 1, 2, 3, 4].map((i) => <line key={i} x1="26" x2={i % 2 ? 96 : 116} y1={98 + i * 26} y2={98 + i * 26} pathLength={1} className="a-linea" style={{ ['--d' as string]: `${i * 0.25}s` } as CSSProperties} stroke="var(--hero-text)" strokeWidth="3" strokeLinecap="round" opacity="0.85" />)}
      </g>
      {/* caminos al formulario → documentos */}
      {camino('Portada', 'M138 145 C 215 145, 225 55, 300 55', 2.2)}
      {camino('Calendario', 'M138 145 C 215 145, 225 140, 300 140', 2.5)}
      {camino('Anexo técnico', 'M138 145 C 215 145, 225 225, 300 225', 2.8)}
      {/* documentos */}
      {docs.map((x, i) => (
        <g key={x.t} className="a-doc" style={{ ['--d' as string]: `${3 + i * 0.35}s` } as CSSProperties}>
          <rect x="300" y={x.y + 0} width="120" height="70" rx="2" fill="var(--hero-text)" />
          <text x="312" y={x.y + 24} fontSize="11" fontWeight="700" fill="var(--hero)">{x.t}</text>
          {[0, 1, 2].map((l) => <line key={l} x1="312" x2={l === 2 ? 370 : 404} y1={x.y + 38 + l * 9} y2={x.y + 38 + l * 9} stroke="var(--hero-muted)" strokeWidth="2.4" strokeLinecap="round" />)}
        </g>
      ))}
      {/* de los documentos al sello */}
      {camino('Revisión', 'M420 55 C 455 55, 455 145, 488 145', 4.4)}
      {camino('Revisión', 'M420 140 L 488 145', 4.6)}
      {camino('Revisión', 'M420 225 C 455 225, 455 145, 488 145', 4.8)}
      <g className="a-sello" style={{ ['--d' as string]: '5.6s' } as CSSProperties}>
        <circle cx="520" cy="145" r="26" fill="var(--accent)" />
        <path d="M508 146 l9 9 l16 -18" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <circle cx="520" cy="145" r="26" fill="none" stroke="var(--accent)" strokeWidth="2" className="a-pulso" style={{ ['--d' as string]: '0s' } as CSSProperties} />
      <text x="520" y="196" textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--hero-text)">Autorizado</text>
      <text x="360" y="12" textAnchor="middle" fontSize="11" fill="var(--hero-muted)">Documentos</text>
    </svg>
  );
}

const PASOS: { icono: LucideIcon; titulo: string; texto: ReactNode }[] = [
  { icono: ClipboardList, titulo: 'Crea la solicitud', texto: <>En <Link to="/solicitudes" className="text-accent underline">Solicitudes de compra</Link> pulsa <strong>Nueva solicitud</strong>. Ponle un título y elige cómo empezar: <strong>captura manual</strong> o <strong>captura con IA</strong>. Si ya tienes unas bases, un oficio o un anexo en PDF, súbelos ahí mismo como documentos de apoyo (es opcional).</> },
  { icono: PencilLine, titulo: 'Captura los datos', texto: <>Son cinco pasos: datos generales, partidas, requisitos, fechas, y portada y calendario. En la barra de la izquierda ves lo que lleva cada paso y lo que sigue. Lo que escribes se guarda solo como borrador, y <strong>Guardar</strong> te lleva al paso siguiente.</> },
  { icono: FileText, titulo: 'Genera los documentos', texto: <>Con los datos capturados una sola vez, Atalaya arma la <strong>Portada</strong>, el <strong>Calendario</strong> y el <strong>Anexo técnico</strong> en el formato estándar, con marca de borrador. Los ves juntos en miniatura, los amplías para leerlos y los descargas en Word o PDF.</> },
  { icono: Stamp, titulo: 'Revisión y autorización', texto: <>Cada documento avanza por etapas: borrador, revisión técnica, revisión jurídica, por autorizar y autorizado. Quien revisa puede aprobarlo o rechazarlo con un motivo, y vuelve a borrador. Todo queda en la bitácora.</> },
  { icono: Bot, titulo: 'Pregunta al asistente', texto: <>El botón de abajo a la derecha abre el asistente. Sabe en qué pantalla estás y responde sobre tus solicitudes, sus documentos y cómo usar Atalaya, citando de dónde sale cada dato.</> },
];

const IA: { icono: LucideIcon; titulo: string; texto: string }[] = [
  { icono: Sparkles, titulo: 'Captura con IA', texto: 'Cuentas con tus palabras qué necesitas y la IA va llenando el formulario y te pregunta, una cosa a la vez, lo que falte.' },
  { icono: FileText, titulo: 'Leer tus documentos', texto: 'Lee los PDF que subes (con OCR si están escaneados) y propone los datos del formulario a partir de ellos.' },
  { icono: Bot, titulo: 'Asistente', texto: 'Responde preguntas con los datos de tu dependencia y cita la fuente. Si no lo sabe, lo dice.' },
];

const PREGUNTAS: { p: string; r: ReactNode }[] = [
  { p: '¿Se pierde lo que escribo si dejo la captura a medias?', r: 'No. Lo escrito se guarda solo como borrador y puedes seguir otro día.' },
  { p: '¿Quién ve mis solicitudes?', r: 'Las personas de tu misma dependencia con un rol que las puede ver. Cada solicitud tiene una clasificación (pública, reservada o confidencial); lo confidencial se muestra con marca de agua y su consulta queda registrada.' },
  { p: '¿Por qué se cerró mi sesión?', r: 'Por seguridad, la sesión se cierra tras un tiempo sin actividad. Vuelve a entrar y sigue donde estabas.' },
  { p: '¿Dónde cambio mi contraseña?', r: <>En <Link to="/ajustes" className="text-accent underline">Ajustes</Link>, sección Cuenta.</> },
  { p: '¿A quién le aviso de un problema o de un acceso sospechoso?', r: <>En <Link to="/ajustes?seccion=ayuda" className="text-accent underline">Ajustes, Ayuda y soporte</Link> puedes pedir soporte o reportar un incidente de seguridad.</> },
];

/** Panel de esquinas rectas con una regla que se dibuja arriba: sin formas redondeadas genéricas. */
const Panel = ({ children, resaltado = false }: { children: ReactNode; resaltado?: boolean }) => (
  <div className={`h-full border bg-card p-5 ${resaltado ? 'border-primary' : 'border-sep'}`}>
    <div className={`regla mb-4 h-0.5 w-10 ${resaltado ? 'bg-primary' : 'bg-line-strong'}`} aria-hidden />
    {children}
  </div>
);

export function Guia() {
  const { usuario } = useAuth();
  return (
    <>
      <LargeTitle sub="Qué es Atalaya y cómo se usa">Ayuda</LargeTitle>

      <section aria-labelledby="que-es" className="hero mb-12 grid items-center gap-8 rounded-sm p-6 md:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <Revela>
          <h2 id="que-es" className="text-[30px] font-semibold leading-tight tracking-[-0.025em] text-hero-text">¿Qué es Atalaya?</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-hero-muted">
            La plataforma interna con la que el personal de una dependencia <strong className="text-hero-text">prepara sus solicitudes de compra</strong> (licitación pública de bienes y servicios) sin errores y a tiempo.
          </p>
          <ul className="mt-4 space-y-2 text-[14px] text-hero-muted">
            <li className="flex gap-3"><span className="mt-2 size-1.5 shrink-0 rounded-sm bg-accent" aria-hidden /><span><strong className="text-hero-text">Capturas una sola vez</strong> y Atalaya arma la portada, el calendario y el anexo técnico en el formato estándar.</span></li>
            <li className="flex gap-3"><span className="mt-2 size-1.5 shrink-0 rounded-sm bg-accent" aria-hidden /><span><strong className="text-hero-text">Lleva la revisión y la autorización</strong> por cada área, etapa por etapa.</span></li>
            <li className="flex gap-3"><span className="mt-2 size-1.5 shrink-0 rounded-sm bg-accent" aria-hidden /><span><strong className="text-hero-text">Deja un registro que no se puede alterar</strong> de todo lo que se hace.</span></li>
          </ul>
          <p className="mt-4 text-[13px] text-hero-muted">Todo sale como <em>borrador</em>: lo revisan y aprueban personas. La IA ayuda a capturar y a consultar, nunca aprueba ni valida.{usuario && <> Hoy entraste como <strong className="text-hero-text">{ROL_ETIQUETA[usuario.rol] ?? usuario.rol}</strong>.</>}</p>
        </Revela>
        <Revela d={0.15}><FlujoAtalaya /></Revela>
      </section>

      <h2 className="mb-4 text-[20px] font-semibold tracking-[-0.01em]">Cómo se usa</h2>
      <ol className="mb-12 grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Pasos para preparar una solicitud">
        {PASOS.map((p, i) => (
          <li key={p.titulo}>
            <Revela d={(i % 3) * 0.08} className="h-full">
              <Panel>
                <div className="mb-2 flex items-center gap-3">
                  <span className="tabular grid size-8 shrink-0 place-items-center rounded-sm border border-line-strong text-[13px] font-semibold" aria-hidden>{i + 1}</span>
                  <h3 className="flex items-center gap-2 text-[15px] font-semibold"><p.icono size={16} className="text-accent" aria-hidden />{p.titulo}</h3>
                </div>
                <p className="text-[14px] leading-relaxed text-ink-2">{p.texto}</p>
              </Panel>
            </Revela>
          </li>
        ))}
      </ol>

      <Revela><h2 className="mb-1 text-[20px] font-semibold tracking-[-0.01em]">Qué hace la IA y qué no</h2>
        <p className="mb-4 max-w-3xl text-[14px] text-ink-2">Solo lee los datos de tu propia dependencia y según tu rol. Nunca guarda, aprueba, valida ni autoriza: lo que propone lo revisas tú y lo guardas tú. Las reglas de validación son fijas, no IA.</p></Revela>
      <div className="mb-12 grid gap-4 md:grid-cols-3">
        {IA.map((x, i) => (
          <Revela key={x.titulo} d={i * 0.1} className="h-full">
            <Panel>
              <div className="mb-1 flex items-center gap-2 text-[15px] font-semibold"><x.icono size={16} className="text-accent" aria-hidden />{x.titulo}</div>
              <p className="text-[13px] leading-relaxed text-ink-2">{x.texto}</p>
            </Panel>
          </Revela>
        ))}
      </div>

      <Revela><h2 className="mb-4 text-[20px] font-semibold tracking-[-0.01em]">Quién hace qué</h2></Revela>
      <div className="mb-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ROLES.map((r, i) => (
          <Revela key={r} d={(i % 3) * 0.08} className="h-full">
            <Panel resaltado={usuario?.rol === r}>
              <div className="flex items-center gap-2 text-[14px] font-semibold">{ROL_ETIQUETA[r]}{usuario?.rol === r && <span className="bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-white">Tu rol</span>}</div>
              <p className="mt-1 text-[13px] text-ink-2">{ROL_DESCRIPCION[r]}</p>
            </Panel>
          </Revela>
        ))}
      </div>

      <Revela><h2 className="mb-4 flex items-center gap-2 text-[20px] font-semibold tracking-[-0.01em]"><ShieldCheck size={18} aria-hidden />Preguntas frecuentes</h2></Revela>
      <div className="mb-8 divide-y divide-sep border-y border-sep">
        {PREGUNTAS.map((q, i) => (
          <Revela key={q.p} d={i * 0.05}>
            <details className="group py-3">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[14px] font-medium marker:hidden">{q.p}<span className="text-[18px] leading-none text-muted transition-transform duration-300 group-open:rotate-45" aria-hidden>+</span></summary>
              <p className="mt-2 max-w-3xl text-[14px] leading-relaxed text-ink-2">{q.r}</p>
            </details>
          </Revela>
        ))}
      </div>
      <p className="flex items-center gap-2 text-[12px] text-muted"><Lock size={12} aria-hidden />Tu actividad en Atalaya queda registrada. Consulta los <Link to="/legal/terminos" className="underline">términos de uso</Link> y el <Link to="/legal/privacidad" className="underline">aviso de privacidad</Link>.</p>
    </>
  );
}
