import type { Response } from 'express';
import { env } from '../config/env';

export const ACCESS_COOKIE = 'licitaia_access';
export const REFRESH_COOKIE = 'licitaia_refresh';
/** El refresh solo viaja a /api/auth/*: no se envía en el resto de peticiones. */
const REFRESH_PATH = '/api/auth';

const base = { httpOnly: true, sameSite: 'lax', secure: env.COOKIE_SECURE } as const;

export function ponerCookies(res: Response, access: string, refresh: string) {
  res.cookie(ACCESS_COOKIE, access, { ...base, path: '/', maxAge: env.ACCESS_TTL_MIN * 60_000 });
  res.cookie(REFRESH_COOKIE, refresh, { ...base, path: REFRESH_PATH, maxAge: env.REFRESH_TTL_DAYS * 86_400_000 });
}

export function quitarCookies(res: Response) {
  res.clearCookie(ACCESS_COOKIE, { ...base, path: '/' });
  res.clearCookie(REFRESH_COOKIE, { ...base, path: REFRESH_PATH });
}
