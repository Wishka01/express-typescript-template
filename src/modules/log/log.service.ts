import type { AuthEvent } from './log.models.ts';
import type { LogRepository } from './log.repository.ts';

export class LogService {
  private _repository: LogRepository;

  /**
   * Recibe el repositorio de eventos de autenticación.
   * @param repository Persistencia de la bitácora.
   */
  constructor(repository: LogRepository) {
    this._repository = repository;
  }

  /**
   * Registra un evento y aísla una falla de escritura de la operación principal.
   * @param event Evento permitido por el contrato de la bitácora.
   */
  async recordAuthEvent(event: AuthEvent): Promise<void> {
    try {
      await this._repository.insertAuthEvent(event);
    } catch (error) {
      console.error('Falla al registrar un evento de autenticación.', event.operation, error instanceof Error ? error.name : typeof error);
    }
  }
}
