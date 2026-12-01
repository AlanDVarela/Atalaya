import { CambiarPasswordSchema, PASSWORD_MIN, permisosDe, type Rol } from '@licitaia/shared';
import { Check, Circle } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Avatar, Button, Card, ErrorMsg, Field, Input, LargeTitle } from '../components/ui';
import { api } from '../lib/api';
import { ROL_ETIQUETA, useAuth } from '../lib/auth';
import { PERMISO_INFO } from '../lib/permisos-info';

/** Mi cuenta: datos de la persona y cambio voluntario de contraseña (para cualquier rol). */
export function Cuenta() {
  const { usuario, recargar } = useAuth();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [confirma, setConfirma] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [ok, setOk] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const requisitos = [
    { ok: nueva.length >= PASSWORD_MIN, texto: `Al menos ${PASSWORD_MIN} caracteres` },
    { ok: nueva.length > 0 && nueva === confirma, texto: 'Las dos contraseñas coinciden' },
    { ok: nueva.length > 0 && nueva !== actual, texto: 'Es distinta de la actual' },
  ];

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null); setOk(false);
    const v = CambiarPasswordSchema.safeParse({ passwordActual: actual, passwordNueva: nueva });
    if (!v.success) return setError(new Error(v.error.issues[0]!.message));
    if (nueva !== confirma) return setError(new Error('Las contraseñas no coinciden'));
    setEnviando(true);
    try {
      await api('/auth/cambiar-password', { body: v.data });
      setActual(''); setNueva(''); setConfirma(''); setOk(true);
      await recargar();
    } catch (err) {
      setError(err as Error);
    } finally {
      setEnviando(false);
    }
  }

  const permisos = usuario ? permisosDe(usuario.rol as Rol) : [];
  return (
    <>
      <LargeTitle sub="Tus datos y tu contraseña">Mi cuenta</LargeTitle>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-3">
            {usuario && <Avatar usuario={usuario} tamano={56} />}
            <h2 className="text-[16px] font-semibold">Datos</h2>
          </div>
          <dl className="space-y-2 text-[14px]">
            <div className="flex justify-between gap-4"><dt className="text-muted">Nombre</dt><dd className="font-medium">{usuario?.nombre}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted">Correo</dt><dd className="font-medium">{usuario?.email}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted">Rol</dt><dd className="font-medium">{ROL_ETIQUETA[usuario?.rol ?? ''] ?? usuario?.rol}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted">Área</dt><dd className="font-medium">{usuario?.dependenciaNombre ?? '—'}</dd></div>
          </dl>
          <h3 className="mb-2 mt-5 text-[13px] font-medium text-muted">Lo que tu rol te permite</h3>
          <ul className="space-y-1 text-[13px]">
            {permisos.map((p) => <li key={p} className="flex items-center gap-2"><Check size={14} className="text-ok" aria-hidden />{PERMISO_INFO[p]?.label ?? p}</li>)}
          </ul>
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 text-[16px] font-semibold">Cambiar contraseña</h2>
          <form onSubmit={enviar} className="space-y-4" noValidate>
            <Field label="Contraseña actual"><Input type="password" autoComplete="current-password" value={actual} onChange={(e) => setActual(e.target.value)} /></Field>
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
            {ok && <p role="status" className="text-[13px] text-ok">Contraseña actualizada. Tus otras sesiones se cerraron.</p>}
            <Button type="submit" disabled={enviando} aria-busy={enviando}>{enviando ? 'Guardando…' : 'Guardar contraseña'}</Button>
          </form>
        </Card>
      </div>
    </>
  );
}
