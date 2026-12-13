import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { LogService } from '../log/log.service.ts';
import type { SignInInput, SignInResult, UserSummary } from './auth.models.ts';
import type { AuthRepository } from './auth.repository.ts';

export const sessionLifetimeMs = 8 * 60 * 60 * 1000;

/**
 * Deriva un hash de contraseña para persistirlo con su sal.
 * @param password Contraseña que se debe derivar.
 * @param salt Sal aleatoria con representación hexadecimal.
 * @return Sal y clave derivada en formato de almacenamiento.
 */
export function hashPassword(password: string, salt = randomBytes(16).toString('hex')): string {
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

const missingUserHash = hashPassword(randomBytes(32).toString('hex'));

/**
 * Crea la huella utilizada para buscar una sesión sin almacenar su token.
 * @param token Token opaco recibido del navegador.
 * @return Huella SHA-256 de la sesión.
 */
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Comprueba la contraseña contra el formato de almacenamiento.
 * @param password Contraseña presentada por el operador.
 * @param storedHash Sal y clave derivada en la base de datos.
 * @return Si la clave derivada coincide con la registrada.
 */
function matchesPassword(password: string, storedHash: string): boolean {
  const [salt, expected] = storedHash.split(':');
  if (!/^[a-f0-9]{32}$/.test(salt ?? '') || !/^[a-f0-9]{128}$/.test(expected ?? '')) return false;
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(expected, 'hex'));
}

export class AuthService {
  private _repository: AuthRepository;
  private _log: LogService;

  /**
   * Construye el servicio de sesión.
   * @param repository Repositorio de identidades y sesiones.
   * @param log Servicio que registra eventos de autenticación.
   */
  constructor(repository: AuthRepository, log: LogService) {
    this._repository = repository;
    this._log = log;
  }

  /**
   * Verifica las credenciales, emite una sesión y reemplaza la anterior cuando corresponde.
   * @param input Identidad y contraseña presentadas.
   * @param previousToken Token previo que se revoca si el acceso fue aceptado.
   * @return Sesión emitida o rechazo por credenciales inválidas.
   */
  async signIn(input: SignInInput, previousToken?: string): Promise<SignInResult> {
    const email = input.email.trim().toLowerCase();
    if (!email || email.length > 254 || !input.password || input.password.length > 256) {
      return this.rejectSignIn();
    }

    const record = await this._repository.findUserCredentials(email);
    if (!matchesPassword(input.password, record?.passwordHash ?? missingUserHash) || !record) {
      return this.rejectSignIn();
    }

    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + sessionLifetimeMs).toISOString();
    const previousTokenHash = previousToken ? hashToken(previousToken) : undefined;
    await this._repository.createSession(hashToken(token), record.id, expiresAt, previousTokenHash);

    await this._log.recordAuthEvent({ operation: 'sign_in', result: 'accepted', userId: record.id });
    return { ok: true, token, user: { id: record.id, name: record.name, email: record.email } };
  }

  /**
   * Registra el rechazo de credenciales sin asociarlo con una identidad.
   * @return Resultado de rechazo del inicio de sesión.
   */
  private async rejectSignIn(): Promise<SignInResult> {
    await this._log.recordAuthEvent({ operation: 'sign_in', result: 'rejected' });
    return { ok: false, code: 'invalid_credentials' };
  }

  /**
   * Recupera la identidad de una sesión vigente.
   * @param token Token opaco recibido de la cookie.
   * @return Identidad pública cuando la sesión es válida.
   */
  async findUser(token: string): Promise<UserSummary | undefined> {
    return this._repository.findSessionUser(hashToken(token));
  }

  /**
   * Revoca la sesión al cerrar el acceso.
   * @param token Token opaco a revocar.
   */
  async signOut(token: string): Promise<void> {
    const userId = await this._repository.deleteSession(hashToken(token));
    if (userId) await this._log.recordAuthEvent({ operation: 'sign_out', result: 'accepted', userId });
  }
}
