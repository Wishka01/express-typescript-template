import express from 'express';
import type { ErrorRequestHandler, Express } from 'express';
import type { Database } from './database/database.ts';
import { createAuthController } from './modules/auth/auth.controller.ts';
import { requireSession } from './modules/auth/auth.middleware.ts';
import { AuthRepository } from './modules/auth/auth.repository.ts';
import { createAuthRouter } from './modules/auth/auth.router.ts';
import { AuthService } from './modules/auth/auth.service.ts';
import { LogRepository } from './modules/log/log.repository.ts';
import { LogService } from './modules/log/log.service.ts';
import { createUserController } from './modules/user/user.controller.ts';
import { UserRepository } from './modules/user/user.repository.ts';
import { createUserRouter } from './modules/user/user.router.ts';
import { UserService } from './modules/user/user.service.ts';

/**
 * Convierte errores de transporte o fallas técnicas en respuestas sin datos internos.
 * @param error Error recibido de Express o de una ruta.
 * @param _request Solicitud que falló.
 * @param response Respuesta HTTP de error.
 * @param next Continuación de Express si la respuesta ya empezó.
 */
const handleHttpError: ErrorRequestHandler = (error, _request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }
  if (error.type === 'entity.parse.failed' || error.type === 'entity.too.large') {
    response.status(error.status).json({ code: 'invalid_input' });
    return;
  }
  console.error('Falla no controlada en la API.', error instanceof Error ? error.name : typeof error);
  response.status(500).json({ code: 'internal_error' });
};

/**
 * Construye la API de Express con sus servicios y manejo de errores.
 * @param database Persistencia usada por los módulos de la API.
 * @param secureCookies Activa cookies Secure para el entorno HTTPS.
 * @return Aplicación que puede montarse en un servidor o en pruebas HTTP.
 */
export function createApp(database: Database, secureCookies: boolean): Express {
  const app = express();
  const log = new LogService(new LogRepository(database));
  const auth = new AuthService(new AuthRepository(database), log);
  const users = new UserService(new UserRepository(database));
  const authenticate = requireSession(auth);

  app.disable('x-powered-by');
  app.use('/api', express.json({ limit: '8kb' }));
  /**
   * Protege respuestas privadas contra almacenamiento y solicitudes entre sitios.
   * @param request Solicitud que indica su origen cuando el navegador lo informa.
   * @param response Respuesta de la API.
   * @param next Siguiente capa cuando la solicitud puede continuar.
   */
  app.use('/api', (request, response, next) => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    if (request.get('Sec-Fetch-Site') === 'cross-site') {
      response.status(403).json({ code: 'cross_site_request' });
      return;
    }
    next();
  });
  app.use('/api/v1', createAuthRouter(createAuthController(auth, secureCookies), authenticate));
  app.use('/api/v1', createUserRouter(createUserController(users), authenticate));
  /**
   * Entrega una respuesta uniforme para una ruta desconocida.
   * @param _request Solicitud sin ruta coincidente.
   * @param response Respuesta HTTP de ruta inexistente.
   */
  app.use((_request, response) => {
    response.status(404).json({ code: 'route_not_found' });
  });
  app.use(handleHttpError);
  return app;
}
