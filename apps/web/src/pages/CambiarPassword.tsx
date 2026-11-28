import { CambiarPasswordSchema, PASSWORD_MIN } from '@licitaia/shared';
import { Check, Circle } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button, ErrorMsg, Field, Input, Logo } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';

export function CambiarPassword() {
  const { salir, recargar } = useAuth();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [confirma, setConfirma] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [enviando, setEnviando] = useState(false);

  const requisitos = [
    { ok: nueva.length >= PASSWORD_MIN, texto: `Al menos ${PASSWORD_MIN} caracteres` },
    { ok: nueva.length > 0 && nueva === confirma, texto: 'Las dos contraseñas coinciden' },
    { ok: nueva.length > 0 && nueva !== actual, texto: 'Es distinta de la contraseña temporal' },
  ];

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const v = CambiarPasswordSchema.safeParse({ passwordActual: actual, passwordNueva: nueva });
    if (!v.success) return setError(new Error(v.error.issues[0]!.message));
    if (nueva !== confirma) return setError(new Error('Las contraseñas no coinciden'));
    setEnviando(true);
    try {
      await api('/auth/cambiar-password', { body: v.data });
      await recargar();
    } catch (err) {
      setError(err as Error);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-card lg:grid-cols-2">
      <section className="flex flex-col px-6 py-6 sm:px-12">
        <Logo />
        <div className="mx-auto flex w-full max-w-[360px] flex-1 flex-col justify-center py-12">
          <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em]">Crea tu contraseña</h1>
          <p className="mb-6 mt-1 text-[14px] text-muted">Por seguridad, debes cambiar la contraseña temporal para continuar.</p>
          <form onSubmit={enviar} className="space-y-4" noValidate>
            <Field label="Contraseña temporal"><Input type="password" autoComplete="current-password" autoFocus value={actual} onChange={(e) => setActual(e.target.value)} /></Field>
            <Field label="Contraseña nueva"><Input type="password" autoComplete="new-password" value={nueva} onChange={(e) => setNueva(e.target.value)} /></Field>
            <Field label="Confirma la contraseña nueva"><Input type="password" autoComplete="new-password" value={confirma} onChange={(e) => setConfirma(e.target.value)} /></Field>
            <ul className="space-y-1 text-[13px]" aria-label="Requisitos de la contraseña">
              {requisitos.map((r) => (
                <li key={r.texto} className={`flex items-center gap-2 ${r.ok ? 'text-ok' : 'text-muted'}`}>
                  {r.ok ? <Check size={14} aria-hidden /> : <Circle size={14} aria-hidden />}
                  <span>{r.texto}{r.ok ? ' (cumplido)' : ''}</span>
                </li>
              ))}
            </ul>
            <ErrorMsg error={error} />
            <Button type="submit" className="w-full" disabled={enviando} aria-busy={enviando}>{enviando ? 'Guardando…' : 'Guardar contraseña'}</Button>
          </form>
          <button onClick={() => void salir()} className="mt-4 text-center text-[13px] text-muted underline hover:text-ink">Cerrar sesión</button>
        </div>
      </section>
      <aside className="relative m-4 hidden overflow-hidden rounded-[20px] bg-hero lg:block" aria-hidden><img src="/hero.jpg" alt="" className="absolute inset-0 size-full object-cover" /><div className="absolute inset-0 bg-hero/30" /></aside>
    </div>
  );
}
