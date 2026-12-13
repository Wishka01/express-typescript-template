import { PGlite } from '@electric-sql/pglite';
import type { Transaction } from '@electric-sql/pglite';
import type { Database, SqlExecutor } from './database.ts';

/**
 * Adapta la conexión embebida o su transacción al contrato de consultas.
 * @param connection Conexión embebida activa.
 * @return Ejecutor de consultas parametrizadas y bloques SQL.
 */
function embeddedExecutor(connection: PGlite | Transaction): SqlExecutor {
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
      await connection.exec(sql);
    },
  };
}

/**
 * Abre PostgreSQL embebido en memoria para la demostración y las pruebas.
 * @return Adaptador de base aislado sin archivos persistentes.
 */
export async function createEmbeddedDatabase(): Promise<Database> {
  const database = await PGlite.create();
  return {
    ...embeddedExecutor(database),
    /**
     * Ejecuta la función en una transacción de PostgreSQL embebido.
     * @param operation Operación a ejecutar de manera atómica.
     * @return Resultado de la operación después de confirmar.
     */
    transaction(operation) {
      return database.transaction(
        /**
         * Adapta la conexión de la transacción antes de invocar la operación.
         * @param transaction Conexión transaccional activa.
         * @return Resultado devuelto por la operación.
         */
        (transaction) => operation(embeddedExecutor(transaction)),
      );
    },
    /**
     * Libera la instancia de PostgreSQL embebido.
     * @return Promesa resuelta al liberar los recursos.
     */
    close: () => database.close(),
  };
}
