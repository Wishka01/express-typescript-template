import { createApp } from './app.ts';
import { migrateDatabase } from './database/database.ts';
import { createEmbeddedDatabase } from './database/embedded.ts';
import { seedDemo } from './database/demo-data.ts';

const password = process.env.DEMO_PASSWORD;
if (!password || password.length < 8 || password.length > 256) {
  throw new Error('Definí DEMO_PASSWORD con una contraseña de prueba de entre 8 y 256 caracteres.');
}
if (process.env.NODE_ENV === 'production') throw new Error('La demostración requiere un entorno local.');

const port = Number(process.env.PORT ?? 4300);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT debe ser un puerto válido.');

const database = await createEmbeddedDatabase();
try {
  await migrateDatabase(database);
  await seedDemo(database, password);
  const server = createApp(database, false).listen(port, '127.0.0.1');
  /**
   * Informa la dirección de la API de demostración cuando queda disponible.
   */
  server.on('listening', () => {
    console.info(`API de demostración en http://127.0.0.1:${port}/api/v1`);
  });
  /**
   * Libera la base temporal y señala una falla de arranque.
   * @param error Error emitido por el servidor de demostración.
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
