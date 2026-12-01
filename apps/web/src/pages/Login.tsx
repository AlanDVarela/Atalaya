import { LoginSchema } from '@licitaia/shared';
import { Eye, EyeOff } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { Button, ErrorMsg, Field, Input, Logo } from '../components/ui';
import { useAuth } from '../lib/auth';

export function Login() {
  const { usuario, entrar } = useAuth();
  const [sp] = useSearchParams();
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
    <div className="grid min-h-screen bg-card lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section className="flex flex-col px-6 py-7 sm:px-14 lg:px-20">
        <Logo />
        <div className="flex w-full max-w-[380px] flex-1 flex-col justify-center py-14">
          {sp.get('motivo') === 'inactividad' && <p role="status" className="mb-4 rounded-lg border border-warn/40 bg-warn/10 px-4 py-3 text-[13px] text-warn">Cerramos tu sesión por inactividad. Entra de nuevo para continuar.</p>}
          <h1 className="text-[30px] font-semibold leading-tight tracking-[-0.025em]">Entrar a Atalaya</h1>
          <p className="mb-8 mt-2 text-[15px] leading-relaxed text-ink-2">Con tu correo institucional y tu contraseña.</p>
          <form onSubmit={enviar} className="space-y-5" noValidate>
            <Field label="Correo electrónico"><Input type="email" autoComplete="username" autoFocus placeholder="nombre.apellido@jalisco.gob.mx" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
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
            <Button type="submit" className="w-full" disabled={enviando} aria-busy={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</Button>
          </form>
          <p className="mt-8 text-[13px] leading-relaxed text-muted">Si no puedes entrar, pide al administrador de tu dependencia que restablezca tu contraseña.</p>
          <p className="mt-3 text-[12px] text-muted">Uso exclusivo del personal autorizado; la actividad se registra. <Link className="underline" to="/legal/terminos">Términos de uso</Link> y <Link className="underline" to="/legal/privacidad">aviso de privacidad</Link>.</p>
        </div>
      </section>

      <aside className="relative hidden overflow-hidden bg-hero lg:block" aria-hidden>
        <img src="/hero.jpg" alt="" className="absolute inset-0 size-full object-cover object-[50%_72%]" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/60 to-transparent" />
        <p className="absolute bottom-10 left-12 right-12 max-w-sm text-[17px] leading-snug text-white/95">Anexo técnico, portada y calendario de tu compra, en un solo lugar.</p>
      </aside>
    </div>
  );
}
