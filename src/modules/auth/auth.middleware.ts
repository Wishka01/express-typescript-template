import type { Request, RequestHandler } from 'express';
import { readSessionToken } from '../../http/session-cookie.ts';
import type { UserSummary } from './auth.models.ts';
import type { AuthService } from './auth.service.ts';

type SessionLocals = { user: UserSummary };
export type AuthenticatedHandler = RequestHandler<Request['params'], unknown, unknown, Request['query'], SessionLocals>;

/**
 * Crea el middleware que exige una sesión vigente para acceder a una ruta.
 * @param service Servicio que comprueba la sesión.
 * @return Middleware que incorpora la identidad pública a la respuesta.
 */
export function requireSession(service: AuthService): AuthenticatedHandler {
  /**
   * Resuelve la identidad de la cookie y autoriza el paso al controlador.
   * @param request Solicitud que puede contener la cookie de sesión.
   * @param response Respuesta que conserva la identidad autenticada.
   * @param next Siguiente capa de Express.
   */
  return async (request, response, next) => {
    const token = readSessionToken(request);
    const user = token ? await service.findUser(token) : undefined;
    if (!user) {
      response.status(401).json({ code: 'session_required' });
      return;
    }

    response.locals.user = user;
    next();
  };
}
