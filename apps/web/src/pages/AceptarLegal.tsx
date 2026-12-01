import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, ErrorMsg, Logo } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { PRIVACIDAD_CORTO, PRIVACIDAD_VERSION, TERMINOS, TERMINOS_VERSION } from '../lib/legal';
import { AvisoBorrador, Secciones } from './Legal';

/** Primer inicio de sesión (y cada vez que cambia la versión): se deben aceptar los términos y ver el aviso de privacidad. */
export function AceptarLegal() {
  const { salir, recargar } = useAuth();
  const [acepto, setAcepto] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function aceptar() {
    setEnviando(true); setError(null);
    try { await api('/auth/aceptar-legal', { method: 'POST', body: {} }); await recargar(); } catch (e) { setError(e as Error); } finally { setEnviando(false); }
  }

  return (
    <div className="min-h-screen bg-card">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-6 py-6"><Logo /><button onClick={() => void salir()} className="text-[13px] text-muted underline hover:text-ink">Cerrar sesión</button></header>
      <main className="mx-auto max-w-3xl space-y-6 px-6 pb-16">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em]">Antes de empezar</h1>
          <p className="mt-1 text-[14px] text-muted">Para usar Atalaya debes aceptar los términos de uso institucional y conocer el aviso de privacidad. Tu aceptación queda registrada con su versión y fecha.</p>
        </div>
        <AvisoBorrador />
        <section aria-labelledby="t-terminos" className="rounded-xl border border-sep p-5">
          <h2 id="t-terminos" className="mb-3 text-[18px] font-semibold">Términos de uso <span className="tabular text-[12px] font-normal text-muted">versión {TERMINOS_VERSION}</span></h2>
          <div className="max-h-72 overflow-y-auto pr-2" tabIndex={0} aria-label="Texto de los términos de uso"><Secciones items={TERMINOS} /></div>
        </section>
        <section aria-labelledby="t-priv" className="rounded-xl border border-sep p-5">
          <h2 id="t-priv" className="mb-3 text-[18px] font-semibold">Aviso de privacidad (versión corta) <span className="tabular text-[12px] font-normal text-muted">versión {PRIVACIDAD_VERSION}</span></h2>
          <div className="max-h-60 overflow-y-auto pr-2" tabIndex={0} aria-label="Texto del aviso de privacidad"><Secciones items={PRIVACIDAD_CORTO} /></div>
          <p className="mt-3 text-[13px]"><Link className="text-accent underline" to="/legal/privacidad" target="_blank" rel="noopener">Leer el aviso de privacidad integral</Link></p>
        </section>
        <label className="flex items-start gap-3 text-[14px]">
          <input type="checkbox" className="mt-1 size-4 accent-primary" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} />
          <span>He leído y acepto los términos de uso institucional, y he leído el aviso de privacidad.</span>
        </label>
        <ErrorMsg error={error} />
        <Button disabled={!acepto || enviando} onClick={() => void aceptar()}>{enviando ? 'Guardando…' : 'Aceptar y continuar'}</Button>
      </main>
    </div>
  );
}
