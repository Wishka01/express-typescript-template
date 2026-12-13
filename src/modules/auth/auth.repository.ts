import type { SqlExecutor } from '../../database/database.ts';
import type { UserSummary } from './auth.models.ts';

type UserRow = Pick<UserSummary, 'id' | 'name' | 'email'>;
type UserWithPassword = UserRow & { passwordHash: string };

export class AuthRepository {
  private _database: SqlExecutor;

  /**
   * Recibe el ejecutor de las consultas de identidad y sesión.
   * @param database Ejecutor de SQL del proyecto.
   */
  constructor(database: SqlExecutor) {
    this._database = database;
  }

  /**
   * Busca los datos necesarios para comprobar las credenciales.
   * @param email Correo normalizado de la identidad.
   * @return Datos de la identidad y hash de contraseña, si existe.
   */
  async findUserCredentials(email: string): Promise<UserWithPassword | undefined> {
    const { rows } = await this._database.query<UserWithPassword>(
      'SELECT id, name, email, password_hash AS "passwordHash" FROM users WHERE email = $1', [email],
    );
    return rows[0];
  }

  /**
   * Registra la nueva sesión y revoca el token anterior en la misma sentencia.
   * @param tokenHash Huella del token emitido.
   * @param userId Identidad asociada con la sesión.
   * @param expiresAt Fecha y hora de vencimiento en formato ISO.
   * @param previousTokenHash Huella de la sesión anterior, si corresponde.
   */
  async createSession(tokenHash: string, userId: string, expiresAt: string, previousTokenHash?: string): Promise<void> {
    await this._database.query(`
      WITH previous_session AS (DELETE FROM sessions WHERE token_hash = $4)
      INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)`,
    [tokenHash, userId, expiresAt, previousTokenHash ?? null]);
  }

  /**
   * Busca la proyección pública de la identidad asociada a una sesión vigente.
   * @param tokenHash Huella del token recibido.
   * @return Datos públicos de la identidad cuando la sesión sigue vigente.
   */
  async findSessionUser(tokenHash: string): Promise<UserSummary | undefined> {
    const { rows } = await this._database.query<UserRow>(`
      SELECT users.id, users.name, users.email
      FROM sessions JOIN users ON users.id = sessions.user_id
      WHERE sessions.token_hash = $1 AND sessions.expires_at > CURRENT_TIMESTAMP`, [tokenHash]);
    return rows[0];
  }

  /**
   * Elimina una sesión identificada por su huella.
   * @param tokenHash Huella del token a revocar.
   * @return Identidad asociada si se revocó una sesión vigente.
   */
  async deleteSession(tokenHash: string): Promise<string | undefined> {
    const { rows } = await this._database.query<{ userId: string | null }>(`
      DELETE FROM sessions WHERE token_hash = $1
      RETURNING CASE WHEN expires_at > CURRENT_TIMESTAMP THEN user_id END AS "userId"`, [tokenHash]);
    return rows[0]?.userId ?? undefined;
  }
}
