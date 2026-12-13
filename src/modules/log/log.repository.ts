import type { SqlExecutor } from '../../database/database.ts';
import type { AuthEvent } from './log.models.ts';

export class LogRepository {
  private _database: SqlExecutor;

  /**
   * Recibe el ejecutor de las escrituras de la bitácora.
   * @param database Ejecutor de SQL del proyecto.
   */
  constructor(database: SqlExecutor) {
    this._database = database;
  }

  /**
   * Persiste un evento de autenticación con la fecha de la base.
   * @param event Operación, resultado e identidad cuando corresponde.
   */
  async insertAuthEvent(event: AuthEvent): Promise<void> {
    const userId = event.result === 'accepted' ? event.userId : null;
    await this._database.query(
      'INSERT INTO auth_events (operation, result, user_id) VALUES ($1, $2, $3)',
      [event.operation, event.result, userId],
    );
  }
}
