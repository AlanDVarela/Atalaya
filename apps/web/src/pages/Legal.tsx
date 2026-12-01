import { ArrowLeft, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Logo, Segmented } from '../components/ui';
import { AVISO_BORRADOR, PRIVACIDAD_CORTO, PRIVACIDAD_INTEGRAL, PRIVACIDAD_VERSION, TERMINOS, TERMINOS_VERSION, fechaLegal, type Seccion } from '../lib/legal';

export function AvisoBorrador() {
  return (
    <p role="note" className="flex items-start gap-2 rounded-lg border border-warn/40 bg-warn/10 px-4 py-3 text-[13px] font-medium text-warn">
      <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />{AVISO_BORRADOR}
    </p>
  );
}

export function Secciones({ items }: { items: Seccion[] }) {
  return (
    <div className="space-y-5">
      {items.map((s) => (
        <section key={s.titulo}>
          <h2 className="text-[16px] font-semibold">{s.titulo}</h2>
          <div className="mt-1 space-y-2 text-[14px] leading-relaxed text-ink-2">{s.cuerpo.map((p) => <p key={p}>{p}</p>)}</div>
        </section>
      ))}
    </div>
  );
}

/** Páginas públicas (se pueden leer antes de entrar): /legal/terminos y /legal/privacidad. */
export function Legal() {
  const { doc } = useParams();
  const nav = useNavigate();
  const [version, setVersion] = useState<'corto' | 'integral'>('corto');
  if (doc !== 'terminos' && doc !== 'privacidad') return <Navigate to="/legal/terminos" replace />;
  const esTerminos = doc === 'terminos';
  return (
    <div className="min-h-screen bg-card">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-6 py-6"><Logo /><button onClick={() => (window.history.length > 1 ? nav(-1) : nav('/login'))} className="flex min-h-9 items-center gap-1 text-[14px] text-accent"><ArrowLeft size={16} aria-hidden />Volver</button></header>
      <main className="mx-auto max-w-3xl space-y-6 px-6 pb-16">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em]">{esTerminos ? 'Términos de uso institucional' : 'Aviso de privacidad para personal'}</h1>
          <p className="tabular mt-1 text-[13px] text-muted">Versión {esTerminos ? TERMINOS_VERSION : PRIVACIDAD_VERSION}, {fechaLegal(esTerminos ? 'TERMINOS' : 'PRIVACIDAD')}</p>
        </div>
        <AvisoBorrador />
        {!esTerminos && <Segmented opciones={[{ id: 'corto', label: 'Versión corta' }, { id: 'integral', label: 'Versión integral' }]} valor={version} onChange={setVersion} />}
        <Secciones items={esTerminos ? TERMINOS : version === 'corto' ? PRIVACIDAD_CORTO : PRIVACIDAD_INTEGRAL} />
        <p className="text-[13px] text-muted">{esTerminos ? <>Consulta también el <Link className="text-accent underline" to="/legal/privacidad">aviso de privacidad</Link>.</> : <>Consulta también los <Link className="text-accent underline" to="/legal/terminos">términos de uso</Link>.</>}</p>
      </main>
    </div>
  );
}
