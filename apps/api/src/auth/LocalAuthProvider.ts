import type { Usuario } from '@prisma/client';
import { prisma } from '../config/prisma';
import type { AuthProvider, ResultadoAuth } from './AuthProvider';
import { hashDeRelleno, verificarPassword } from './password';

export const LocalAuthProvider: AuthProvider = {
  async autenticar(email, password): Promise<ResultadoAuth> {
    const u = await prisma.usuario.findUnique({ where: { email } });
    if (!u || u.proveedor !== 'LOCAL') {
      await verificarPassword(await hashDeRelleno(), password); // mismo costo que un usuario real
      return { usuario: null, motivo: 'DESCONOCIDO' };
    }
    const ok = await verificarPassword(u.passwordHash, password);
    if (!ok) return { usuario: null, motivo: 'PASSWORD', conocido: u };
    if (!u.activo) return { usuario: null, motivo: 'INACTIVO', conocido: u };
    return { usuario: u };
  },
  verificarPassword: (u: Usuario, password: string) => verificarPassword(u.passwordHash, password),
};
