import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';

const migrationVersions = ['001_initial', '002_auth_events'];

export interface SqlExecutor {
  query<Row extends Record<string, unknown>>(sql: string, values?: unknown[]): Promise<{ rows: Row[] }>;
  execute(sql: string): Promise<void>;
}

export interface Database extends SqlExecutor {
  transaction<Result>(operation: (executor: SqlExecutor) => Promise<Result>): Promise<Result>;
  close(): Promise<void>;
}

/**
 * Adapta el pool o cliente de PostgreSQL al contrato de consultas del proyecto.
 * @param connection Conexión de PostgreSQL activa.
 * @return Ejecutor de consultas parametrizadas y bloques SQL.
 */
function postgresExecutor(connection: pg.Pool | pg.PoolClient): SqlExecutor {
  return {
    /**
     * Ejecuta una consulta sobre la conexión indicada.
     * @param sql Sentencia SQL.
     * @param values Parámetros de la consulta.
     * @return Filas devueltas por la consulta.
     */
    query: (sql, values) => connection.query(sql, values),
    /**
     * Ejecuta un bloque SQL sin resultados de negocio.
     * @param sql Bloque compuesto por una o varias sentencias.
     */
    async execute(sql) {
      await connection.query(sql);
    },
  };
}

/**
 * Crea la conexión administrada para una instancia externa de PostgreSQL.
 * @param connectionString URL de la base de datos del proyecto.
 * @return Adaptador con transacciones sobre una única conexión.
 */
export function createPostgres(connectionString: string): Database {
  const pool = new pg.Pool({ connectionString });
  return {
    ...postgresExecutor(pool),
    /**
     * Ejecuta una operación de negocio sobre una sola conexión transaccional.
     * @param operation Operación que utiliza el ejecutor de la transacción.
     * @return Resultado de la operación después de confirmar.
     */
    async transaction(operation) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await operation(postgresExecutor(client));
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },
    /**
     * Libera las conexiones del pool.
     * @return Promesa resuelta al cerrar el pool.
     */
    close: () => pool.end(),
  };
}

/**
 * Comprueba que estén registradas todas las migraciones requeridas por la API.
 * @param database Ejecutor que consulta el registro del esquema.
 */
export async function requireCurrentSchema(database: SqlExecutor): Promise<void> {
  const { rows } = await database.query<{ version: string }>(
    'SELECT version FROM schema_migrations WHERE version = ANY($1::text[])', [migrationVersions],
  );
  if (rows.length !== migrationVersions.length) {
    throw new Error('El esquema de la API está incompleto. Ejecutá las migraciones antes de iniciar el servidor.');
  }
}

/**
 * Aplica en orden las migraciones pendientes y preserva los checksums registrados.
 * @param database Adaptador que ejecuta las migraciones.
 */
export async function migrateDatabase(database: Database): Promise<void> {
  /**
   * Serializa la comprobación y la aplicación del esquema.
   * @param transaction Ejecutor asociado a la transacción de migraciones.
   */
  await database.transaction(async (transaction) => {
    await transaction.query("SELECT pg_advisory_xact_lock(341211)::text");
    await transaction.query('CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, checksum text NOT NULL)');
    for (const version of migrationVersions) {
      const sql = await readFile(new URL(`../../migrations/${version}.sql`, import.meta.url), 'utf8');
      const checksum = createHash('sha256').update(sql.replaceAll('\r\n', '\n')).digest('hex');
      const { rows } = await transaction.query<{ checksum: string }>(
        'SELECT checksum FROM schema_migrations WHERE version = $1', [version],
      );
      if (rows[0]) {
        if (rows[0].checksum !== checksum) throw new Error(`La migración ${version} aplicada difiere del archivo local.`);
        continue;
      }

      await transaction.execute(sql);
      await transaction.query('INSERT INTO schema_migrations (version, checksum) VALUES ($1, $2)', [version, checksum]);
    }
  });
}
