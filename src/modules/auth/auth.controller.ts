import type { Request, RequestHandler } from 'express';
import { readSessionToken, sessionCookieName, sessionCookieOptions } from '../../http/session-cookie.ts';
import type { AuthenticatedHandler } from './auth.middleware.ts';
import { sessionLifetimeMs, type AuthService } from './auth.service.ts';

/**
 * Crea los handlers HTTP para gestionar la sesión.
 * @param service Servicio de credenciales y sesiones.
 * @param secureCookies Activa cookies protegidas por HTTPS.
 * @return Handlers de inicio, consulta y cierre de sesión.
 */
export function createAuthController(service: AuthService, secureCookies: boolean) {
  const cookieOptions = sessionCookieOptions(secureCookies);

  /**
   * Valida el cuerpo JSON y entrega la cookie de la nueva sesión.
   * @param request Solicitud con correo y contraseña.
   * @param response Respuesta con la identidad pública o un rechazo.
   */
  const signIn: RequestHandler<Request['params'], unknown, unknown> = async (request, response) => {
    const body = request.body;
    if (!request.is('application/json') || !body || typeof body !== 'object'
      || !('email' in body) || typeof body.email !== 'string'
      || !('password' in body) || typeof body.password !== 'string') {
      response.status(400).json({ code: 'invalid_input' });
      return;
    }

    const result = await service.signIn({ email: body.email, password: body.password }, readSessionToken(request));
    if (!result.ok) {
      response.status(401).json({ code: result.code });
      return;
    }

    response.cookie(sessionCookieName, result.token, { ...cookieOptions, maxAge: sessionLifetimeMs });
    response.status(201).json({ user: result.user });
  };

  /**
   * Devuelve los datos públicos de la identidad autenticada.
   * @param _request Solicitud validada por el middleware de sesión.
   * @param response Respuesta que contiene el perfil público.
   */
  const getSession: AuthenticatedHandler = (_request, response) => {
    response.json({ user: response.locals.user });
  };

  /**
   * Revoca la sesión y elimina la cookie de acceso.
   * @param request Solicitud que puede contener la cookie revocable.
   * @param response Respuesta sin cuerpo que elimina la cookie.
   */
  const signOut: RequestHandler = async (request, response) => {
    const token = readSessionToken(request);
    if (token) await service.signOut(token);
    response.clearCookie(sessionCookieName, cookieOptions).status(204).end();
  };

  return { signIn, getSession, signOut };
}
