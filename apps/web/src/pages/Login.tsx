import { LoginSchema } from '@licitaia/shared';
import { Eye, EyeOff } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { Button, ErrorMsg, Field, Input, Logo } from '../components/ui';
import { useAuth } from '../lib/auth';

export function Login() {
  const { usuario, entrar } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ver, setVer] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (usuario) return <Navigate to={usuario.debeCambiarPassword ? '/cambiar-password' : '/panel'} replace />;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const v = LoginSchema.safeParse({ email, password });
    if (!v.success) return setError(new Error(v.error.issues[0]!.message));
    setEnviando(true);
    try {
      await entrar(v.data.email, v.data.password);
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
          <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em]">Inicia sesión</h1>
          <p className="mb-6 mt-1 text-[14px] text-muted">Acceso para personal de las dependencias</p>
          <form onSubmit={enviar} className="space-y-4" noValidate>
            <Field label="Correo"><Input type="email" autoComplete="username" autoFocus placeholder="tu.correo@dependencia.gob.mx" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
            <Field label="Contraseña">
              <div className="relative">
                <Input type={ver ? 'text' : 'password'} autoComplete="current-password" className="pr-11" value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" onClick={() => setVer((v) => !v)} aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-md text-muted hover:text-ink">
                  {ver ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
                </button>
              </div>
            </Field>
            <ErrorMsg error={error} />
            <Button type="submit" className="w-full" disabled={enviando} aria-busy={enviando}>{enviando ? 'Entrando…' : 'Iniciar sesión'}</Button>
          </form>
          <p className="mt-6 text-center text-[12px] text-muted">¿Problemas para entrar? Contacta al administrador de tu dependencia.</p>
        </div>
      </section>

      <aside className="relative m-4 hidden overflow-hidden rounded-[20px] bg-hero lg:flex lg:items-end" aria-hidden>
        <img src="/hero.jpg" alt="" className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-hero/90 via-hero/30 to-hero/10" />
        <div className="cristal relative m-8 max-w-md rounded-3xl p-7 text-hero-text">
          <p className="font-serif text-[32px] italic leading-[1.15]">Bases de licitación claras, revisadas y a tiempo.</p>
          <div className="mt-6 flex flex-wrap gap-2 text-[12px]">
            <span className="cristal rounded-xl px-3 py-2">Borrador siempre revisable</span>
            <span className="cristal rounded-xl px-3 py-2">Reglas deterministas</span>
          </div>
        </div>
      </aside>
    </div>
  );
}
