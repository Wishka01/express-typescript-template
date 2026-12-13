import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { migrateDatabase, requireCurrentSchema } from '../src/database/database.ts';
import { createEmbeddedDatabase } from '../src/database/embedded.ts';

/**
 * Comprueba que la instalación vacía aplique las migraciones una sola vez.
 */
test('instala y vuelve a verificar el esquema desde una base vacía', async () => {
  const database = await createEmbeddedDatabase();
  try {
    await assert.rejects(requireCurrentSchema(database));
    await migrateDatabase(database);
    await migrateDatabase(database);
    await requireCurrentSchema(database);

    const { rows } = await database.query('SELECT version FROM schema_migrations ORDER BY version');
    assert.deepEqual(rows, [{ version: '001_initial' }, { version: '002_auth_events' }]);
    const { rows: events } = await database.query('SELECT id FROM auth_events');
    assert.deepEqual(events, []);
  } finally {
    await database.close();
  }
});

/**
 * Comprueba la actualización del esquema previo y la detección de un checksum modificado.
 */
test('actualiza una base con 001 sin cambiar sus datos ni el checksum previo', async () => {
  const database = await createEmbeddedDatabase();
  try {
    const initialSql = await readFile(new URL('../migrations/001_initial.sql', import.meta.url), 'utf8');
    const checksum = createHash('sha256').update(initialSql.replaceAll('\r\n', '\n')).digest('hex');
    await database.execute(initialSql);
    await database.execute('CREATE TABLE schema_migrations (version text PRIMARY KEY, checksum text NOT NULL)');
    await database.query('INSERT INTO schema_migrations VALUES ($1, $2)', ['001_initial', checksum]);
    await database.query('INSERT INTO companies (id, name) VALUES ($1, $2)',
      ['10000000-0000-4000-8000-000000000001', 'Empresa preexistente']);

    await assert.rejects(requireCurrentSchema(database), /esquema de la API está incompleto/);
    await migrateDatabase(database);
    await requireCurrentSchema(database);
    await migrateDatabase(database);

    const { rows: initial } = await database.query("SELECT checksum FROM schema_migrations WHERE version = '001_initial'");
    assert.deepEqual(initial, [{ checksum }]);
    const { rows: companies } = await database.query('SELECT name FROM companies');
    assert.deepEqual(companies, [{ name: 'Empresa preexistente' }]);

    await database.execute("UPDATE schema_migrations SET checksum = 'distinto' WHERE version = '001_initial'");
    await assert.rejects(migrateDatabase(database), /migración 001_initial aplicada difiere/);
  } finally {
    await database.close();
  }
});
