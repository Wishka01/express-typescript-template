import type { AuthenticatedHandler } from '../auth/auth.middleware.ts';
import { isUuid, parsePagination } from '../general/general.validation.ts';
import type { UserService } from './user.service.ts';

/**
 * Crea los handlers HTTP del listado y el detalle de usuarios.
 * @param service Servicio de usuarios por empresa.
 * @return Handlers de consulta de usuarios.
 */
export function createUserController(service: UserService) {
  /**
   * Valida el alcance solicitado y devuelve una página de miembros.
   * @param request Solicitud con empresa y parámetros de paginación.
   * @param response Respuesta con la página o un rechazo de la consulta.
   */
  const listUsers: AuthenticatedHandler = async (request, response) => {
    const { companyId } = request.params;
    const pagination = parsePagination(request.query.offset, request.query.limit);
    if (!isUuid(companyId) || !pagination) {
      response.status(400).json({ code: 'invalid_input' });
      return;
    }

    const result = await service.listUsers(response.locals.user.id, companyId, pagination);
    if (!result.ok) {
      response.status(404).json({ code: result.code });
      return;
    }
    response.json(result.page);
  };

  /**
   * Valida la empresa y el miembro y devuelve su detalle público.
   * @param request Solicitud con identificadores de empresa y usuario.
   * @param response Respuesta con el miembro o un rechazo de la consulta.
   */
  const getUser: AuthenticatedHandler = async (request, response) => {
    const { companyId, userId } = request.params;
    if (!isUuid(companyId) || !isUuid(userId)) {
      response.status(400).json({ code: 'invalid_input' });
      return;
    }

    const result = await service.getUser(response.locals.user.id, companyId, userId);
    if (!result.ok) {
      response.status(404).json({ code: result.code });
      return;
    }
    response.json({ user: result.user });
  };

  return { listUsers, getUser };
}
