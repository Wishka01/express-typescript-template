import type { Database } from './database.ts';
import { hashPassword } from '../modules/auth/auth.service.ts';

export const demoCompanies = {
  first: '10000000-0000-4000-8000-000000000001',
  second: '10000000-0000-4000-8000-000000000002',
} as const;

export const demoUsers = {
  administrator: { id: '30000000-0000-4000-8000-000000000001', email: 'admin@example.test', name: 'Elena Arias' },
  member: { id: '30000000-0000-4000-8000-000000000002', email: 'member@example.test', name: 'Camila Salas' },
  otherAdministrator: { id: '30000000-0000-4000-8000-000000000003', email: 'admin-2@example.test', name: 'Daniel Paz' },
  shared: { id: '30000000-0000-4000-8000-000000000004', email: 'shared@example.test', name: 'Lucía Ruiz' },
} as const;

/**
 * Carga dos empresas e identidades ficticias para mostrar los alcances de cada membresía.
 * @param database Base desechable de demostración o pruebas.
 * @param password Contraseña sintética elegida para esta ejecución.
 */
export async function seedDemo(database: Database, password: string): Promise<void> {
  const { first, second } = demoCompanies;
  const { administrator, member, otherAdministrator, shared } = demoUsers;

  /**
   * Inserta empresas, identidades y membresías en la misma transacción.
   * @param transaction Ejecutor asociado a la carga de la demostración.
   */
  await database.transaction(async (transaction) => {
    await transaction.query('INSERT INTO companies (id, name) VALUES ($1, $2), ($3, $4)',
      [first, 'Empresa Norte', second, 'Empresa Sur']);
    for (const user of Object.values(demoUsers)) {
      await transaction.query('INSERT INTO users (id, email, name, password_hash) VALUES ($1, $2, $3, $4)',
        [user.id, user.email, user.name, hashPassword(password)]);
    }

    await transaction.query(`
      INSERT INTO memberships (company_id, user_id, role) VALUES
        ($1, $2, 'administrator'), ($1, $3, 'member'),
        ($4, $5, 'administrator'), ($1, $6, 'administrator'), ($4, $6, 'administrator')`,
    [first, administrator.id, member.id, second, otherAdministrator.id, shared.id]);
  });
}
