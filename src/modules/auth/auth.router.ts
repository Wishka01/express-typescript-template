import { Router } from 'express';
import type { createAuthController } from './auth.controller.ts';
import type { AuthenticatedHandler } from './auth.middleware.ts';

/**
 * Registra las rutas de inicio, consulta y cierre de sesión.
 * @param controller Handlers HTTP de sesión.
 * @param authenticate Middleware que exige una sesión vigente.
 * @return Enrutador de sesión.
 */
export function createAuthRouter(controller: ReturnType<typeof createAuthController>, authenticate: AuthenticatedHandler): Router {
  const router = Router();

  router.post('/session', controller.signIn);
  router.get('/session', authenticate, controller.getSession);
  router.delete('/session', controller.signOut);

  return router;
}
