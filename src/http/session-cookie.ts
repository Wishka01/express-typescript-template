import type { CookieOptions, Request } from 'express';

export const sessionCookieName = 'express_session';
const sessionCookiePattern = new RegExp(`(?:^|;\\s*)${sessionCookieName}=([\\w-]{43})(?:;|$)`);

/**
 * Lee el token de sesión usando el formato fijo emitido por el servidor.
 * @param request Solicitud que puede contener la cookie de sesión.
 * @return Token opaco si está presente y tiene un formato válido.
 */
export function readSessionToken(request: Request): string | undefined {
  return request.headers.cookie?.match(sessionCookiePattern)?.[1];
}

/**
 * Define los atributos compartidos de creación y borrado de la cookie.
 * @param secure Usa el atributo Secure cuando el servicio se expone por HTTPS.
 * @return Opciones de cookie restringida al origen y a la API.
 */
export function sessionCookieOptions(secure: boolean): CookieOptions {
  return { httpOnly: true, sameSite: 'strict', secure, path: '/api' };
}
