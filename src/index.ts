import { createApp } from './app.ts';
import { createPostgres, requireCurrentSchema } from './database/database.ts';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('Definí DATABASE_URL para la instancia del proyecto.');

const port = Number(process.env.PORT ?? 4300);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT debe ser un puerto válido.');

const database = createPostgres(connectionString);
try {
  await requireCurrentSchema(database);
  const server = createApp(database, true).listen(port, '127.0.0.1');
  /**
   * Informa el puerto cuando el servidor queda disponible.
   */
  server.on('listening', () => {
    console.info(`API en http://127.0.0.1:${port}/api/v1`);
  });
  /**
   * Libera la conexión y señala una falla de arranque.
   * @param error Error emitido por el servidor HTTP.
   */
  server.once('error', async (error) => {
    await database.close();
    console.error(error.message);
    process.exitCode = 1;
  });
} catch (error) {
  await database.close();
  throw error;
}
