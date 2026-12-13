import type { SqlExecutor } from '../../database/database.ts';
import type { Pagination } from '../general/general.models.ts';
import type { CompanyUser, CompanyUserPage } from './user.models.ts';

type CompanyUserRow = Pick<CompanyUser, 'id' | 'name' | 'email' | 'role'>;
type CompanyUserPageRow = Pick<CompanyUserPage, 'items' | 'total'>;

export class UserRepository {
  private _database: SqlExecutor;

  /**
   * Recibe el ejecutor de las consultas de membresías.
   * @param database Ejecutor de SQL del proyecto.
   */
  constructor(database: SqlExecutor) {
    this._database = database;
  }

  /**
   * Consulta una página de miembros y su total dentro de la empresa administrada.
   * @param requesterId Identidad autenticada que realiza la consulta.
   * @param companyId Empresa solicitada.
   * @param pagination Desplazamiento y tamaño de la página.
   * @return Página y total para una empresa administrada por el solicitante.
   */
  async findCompanyUsers(requesterId: string, companyId: string, pagination: Pagination): Promise<CompanyUserPage | undefined> {
    const { rows } = await this._database.query<CompanyUserPageRow>(`
      WITH requester AS (
        SELECT company_id FROM memberships
        WHERE user_id = $1 AND company_id = $2 AND role = 'administrator'
      ), members AS (
        SELECT users.id, users.name, users.email, membership.role
        FROM requester
        JOIN memberships membership ON membership.company_id = requester.company_id
        JOIN users ON users.id = membership.user_id
      ), page AS (
        SELECT id, name, email, role FROM members
        ORDER BY name, id
        LIMIT $3 OFFSET $4
      )
      SELECT (SELECT count(*)::integer FROM members) AS total,
             COALESCE((SELECT json_agg(page ORDER BY page.name, page.id) FROM page), '[]'::json) AS items
      FROM requester`, [requesterId, companyId, pagination.limit, pagination.offset]);
    return rows[0];
  }

  /**
   * Consulta un miembro de la empresa cuando el solicitante la administra.
   * @param requesterId Identidad autenticada que realiza la consulta.
   * @param companyId Empresa solicitada.
   * @param userId Miembro solicitado dentro de la empresa.
   * @return Datos públicos y rol local de un miembro accesible.
   */
  async findCompanyUser(requesterId: string, companyId: string, userId: string): Promise<CompanyUser | undefined> {
    const { rows } = await this._database.query<CompanyUserRow>(`
      SELECT users.id, users.name, users.email, membership.role
      FROM memberships requester
      JOIN memberships membership ON membership.company_id = requester.company_id
      JOIN users ON users.id = membership.user_id
      WHERE requester.user_id = $1 AND requester.company_id = $2
        AND requester.role = 'administrator' AND membership.user_id = $3`,
    [requesterId, companyId, userId]);
    return rows[0];
  }
}
