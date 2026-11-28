import { randomInt } from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';

// @node-rs/argon2 usa argon2id por defecto. Parámetros de OWASP: 19 MiB, 2 iteraciones, 1 hilo.
const OPCIONES = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export const hashPassword = (password: string) => hash(password, OPCIONES);

export async function verificarPassword(hashGuardado: string, password: string): Promise<boolean> {
  try {
    return await verify(hashGuardado, password);
  } catch {
    return false;
  }
}

// Hash de relleno: se verifica contra él cuando el correo no existe, para que el tiempo de
// respuesta no delate si la cuenta existe.
let relleno: Promise<string> | undefined;
export const hashDeRelleno = () => (relleno ??= hashPassword('relleno-que-nadie-conoce-0000'));

const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
/** Contraseña temporal legible (sin caracteres ambiguos), 16 caracteres, con CSPRNG. */
export function generarPasswordTemporal(largo = 16): string {
  return Array.from({ length: largo }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');
}
