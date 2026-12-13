import { Router } from 'express';
import type { AuthenticatedHandler } from '../auth/auth.middleware.ts';
import type { createUserController } from './user.controller.ts';

/**
 * Registra las rutas privadas de miembros por empresa.
 * @param controller Handlers HTTP del módulo de usuarios.
 * @param authenticate Middleware de sesión vigente.
 * @return Enrutador de usuarios.
 */
export function createUserRouter(controller: ReturnType<typeof createUserController>, authenticate: AuthenticatedHandler): Router {
  const router = Router();

  router.get('/companies/:companyId/users', authenticate, controller.listUsers);
  router.get('/companies/:companyId/users/:userId', authenticate, controller.getUser);

  return router;
}
