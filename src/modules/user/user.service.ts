import type { Pagination } from '../general/general.models.ts';
import type { GetUserResult, ListUsersResult } from './user.models.ts';
import type { UserRepository } from './user.repository.ts';

export class UserService {
  private _repository: UserRepository;

  /**
   * Recibe el repositorio de miembros de las empresas.
   * @param repository Persistencia de las consultas de usuarios.
   */
  constructor(repository: UserRepository) {
    this._repository = repository;
  }

  /**
   * Lista los miembros de una empresa administrada por el solicitante.
   * @param requesterId Identidad autenticada que realiza la consulta.
   * @param companyId Empresa solicitada.
   * @param pagination Desplazamiento y límite previamente validados.
   * @return Página de usuarios o rechazo por empresa fuera del alcance.
   */
  async listUsers(requesterId: string, companyId: string, pagination: Pagination): Promise<ListUsersResult> {
    const page = await this._repository.findCompanyUsers(requesterId, companyId, pagination);
    return page ? { ok: true, page } : { ok: false, code: 'company_not_found' };
  }

  /**
   * Recupera el perfil público y el rol del miembro solicitado.
   * @param requesterId Identidad autenticada que realiza la consulta.
   * @param companyId Empresa solicitada.
   * @param userId Miembro solicitado.
   * @return Perfil público del miembro o rechazo por usuario fuera del alcance.
   */
  async getUser(requesterId: string, companyId: string, userId: string): Promise<GetUserResult> {
    const user = await this._repository.findCompanyUser(requesterId, companyId, userId);
    return user ? { ok: true, user } : { ok: false, code: 'user_not_found' };
  }
}
