import { createPostgres, migrateDatabase } from './database/database.ts';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('Definí DATABASE_URL para la base de datos autorizada.');

const database = createPostgres(connectionString);
try {
  await migrateDatabase(database);
  console.info('Migraciones verificadas.');
} finally {
  await database.close();
}
