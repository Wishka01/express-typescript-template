import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app.ts';
import { migrateDatabase } from '../src/database/database.ts';
import type { Database } from '../src/database/database.ts';
import { demoCompanies, demoUsers, seedDemo } from '../src/database/demo-data.ts';
import { createEmbeddedDatabase } from '../src/database/embedded.ts';

const password = randomBytes(24).toString('base64url');
const { first: company, second: otherCompany } = demoCompanies;
let database: Database | undefined;
let server: Server | undefined;
let baseUrl: string;

/**
 * Prepara un servidor HTTP y la misma migración usada por el backend.
 */
before(async () => {
  database = await createEmbeddedDatabase();
  await migrateDatabase(database);
  await migrateDatabase(database);
  await seedDemo(database, password);
  server = createApp(database, false).listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
});

/**
 * Cierra el servidor de pruebas y elimina su base en memoria.
 */
after(async () => {
  if (server?.listening) {
    const closed = once(server, 'close');
    server.close();
    await closed;
  }
  await database?.close();
});

/**
 * Inicia sesión por HTTP y extrae la cookie del operador de prueba.
 * @param email Correo de una identidad de prueba.
 * @param previousCookie Cookie previa que el servidor debe reemplazar cuando corresponde.
 * @return Cookie lista para enviar a una ruta privada.
 */
async function signIn(email: string, previousCookie = ''): Promise<string> {
  const response = await fetch(`${baseUrl}/session`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', cookie: previousCookie },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(response.status, 201);
  const { user } = await response.json();
  assert.deepEqual(Object.keys(user).sort(), ['email', 'id', 'name']);
  const cookie = response.headers.get('set-cookie') ?? '';
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Strict/i);
  return cookie.split(';')[0];
}

/**
 * Comprueba el contrato de sesión y los eventos persistidos por Auth y Log.
 */
test('restaura y renueva la sesión con una bitácora de eventos acotada', async () => {
  assert.ok(database);
  const { rows: start } = await database.query<{ id: string }>('SELECT COALESCE(max(id), 0)::text AS id FROM auth_events');
  const cookie = await signIn(demoUsers.administrator.email);
  const headers = { 'Content-Type': 'application/json', cookie };
  const malformed = await fetch(`${baseUrl}/session`, { method: 'POST', headers, body: '{' });
  assert.equal(malformed.status, 400);
  assert.deepEqual(await malformed.json(), { code: 'invalid_input' });

  const denied = await fetch(`${baseUrl}/session`, {
    method: 'POST', headers, body: JSON.stringify({ email: demoUsers.administrator.email, password: `${password}x` }),
  });
  assert.equal(denied.status, 401);
  assert.equal(denied.headers.get('set-cookie'), null);
  assert.equal((await fetch(`${baseUrl}/session`, { headers: { cookie } })).status, 200);

  const renewed = await signIn(demoUsers.administrator.email, cookie);
  assert.notEqual(cookie, renewed);
  assert.equal((await fetch(`${baseUrl}/session`, { headers: { cookie } })).status, 401);
  const restored = await fetch(`${baseUrl}/session`, { headers: { cookie: renewed } });
  assert.equal(restored.status, 200);
  const { user } = await restored.json();
  assert.deepEqual(Object.keys(user).sort(), ['email', 'id', 'name']);

  const closed = await fetch(`${baseUrl}/session`, { method: 'DELETE', headers: { cookie: renewed } });
  assert.equal(closed.status, 204);
  assert.match(closed.headers.get('set-cookie') ?? '', /Expires=/);
  assert.equal((await fetch(`${baseUrl}/session`, { method: 'DELETE', headers: { cookie: renewed } })).status, 204);

  const { rows: events } = await database.query(`
    SELECT operation, result, user_id AS "userId", occurred_at IS NOT NULL AS dated
    FROM auth_events WHERE id > $1 ORDER BY id`, [start[0].id]);
  assert.deepEqual(events, [
    { operation: 'sign_in', result: 'accepted', userId: user.id, dated: true },
    { operation: 'sign_in', result: 'rejected', userId: null, dated: true },
    { operation: 'sign_in', result: 'accepted', userId: user.id, dated: true },
    { operation: 'sign_out', result: 'accepted', userId: user.id, dated: true },
  ]);
});

/**
 * Comprueba que una falla de bitácora preserve el inicio y el cierre de sesión.
 * @param context Contexto de la prueba que restaura el registro de consola.
 */
test('mantiene la sesión y registra el diagnóstico cuando falla la bitácora', async (context) => {
  assert.ok(database);
  /**
   * Evita imprimir la falla esperada y conserva la llamada para la comprobación.
   */
  const diagnostic = context.mock.method(console, 'error', () => {});
  await database.execute('ALTER TABLE auth_events RENAME TO unavailable_auth_events');
  try {
    const cookie = await signIn(demoUsers.administrator.email);
    assert.equal((await fetch(`${baseUrl}/session`, { headers: { cookie } })).status, 200);
    assert.equal((await fetch(`${baseUrl}/session`, { method: 'DELETE', headers: { cookie } })).status, 204);
    assert.equal((await fetch(`${baseUrl}/session`, { headers: { cookie } })).status, 401);
    assert.equal(diagnostic.mock.callCount(), 2);
  } finally {
    await database.execute('ALTER TABLE unavailable_auth_events RENAME TO auth_events');
  }
});

/**
 * Comprueba la paginación y el detalle de usuarios dentro de una membresía administrativa.
 */
test('lista y pagina miembros con su rol local y proyección pública', async () => {
  const cookie = await signIn(demoUsers.administrator.email);
  const url = `${baseUrl}/companies/${company}/users`;
  const headers = { cookie };
  const first = await fetch(`${url}?limit=1`, { headers });
  assert.equal(first.status, 200);
  const { items, total } = await first.json();
  assert.equal(total, 3);
  assert.equal(items.length, 1);
  assert.equal(items[0].email, demoUsers.member.email);
  assert.equal(items[0].role, 'member');
  assert.deepEqual(Object.keys(items[0]).sort(), ['email', 'id', 'name', 'role']);

  const next = await fetch(`${url}?limit=1&offset=1`, { headers });
  assert.equal(next.status, 200);
  const page = await next.json();
  assert.equal(page.total, total);
  assert.equal(page.items.length, 1);
  assert.equal(page.items[0].email, demoUsers.administrator.email);
  const empty = await fetch(`${url}?offset=3`, { headers });
  assert.deepEqual(await empty.json(), { items: [], total });

  const detail = await fetch(`${url}/${items[0].id}`, { headers });
  assert.equal(detail.status, 200);
  assert.deepEqual(await detail.json(), { user: items[0] });

  for (const query of ['?limit=0', '?limit=101', '?offset=-1', '?offset=2147483648', '?limit=1&limit=2']) {
    const invalid = await fetch(url + query, { headers });
    assert.equal(invalid.status, 400);
    assert.deepEqual(await invalid.json(), { code: 'invalid_input' });
  }
  const invalidMember = await fetch(`${url}/malformado`, { headers });
  assert.equal(invalidMember.status, 400);
});

/**
 * Comprueba el rol del solicitante y la pertenencia del miembro a la empresa pedida.
 */
test('aísla el listado y detalle de usuarios entre empresas y roles', async () => {
  const firstCompanyUrl = `${baseUrl}/companies/${company}/users`;
  const secondCompanyUrl = `${baseUrl}/companies/${otherCompany}/users`;
  const outsideMember = demoUsers.otherAdministrator.id;
  const ownMember = demoUsers.member.id;
  assert.equal((await fetch(firstCompanyUrl)).status, 401);
  assert.equal((await fetch(`${firstCompanyUrl}/${ownMember}`)).status, 401);

  const memberCookie = await signIn(demoUsers.member.email);
  assert.equal((await fetch(firstCompanyUrl, { headers: { cookie: memberCookie } })).status, 404);
  assert.equal((await fetch(`${firstCompanyUrl}/${ownMember}`, { headers: { cookie: memberCookie } })).status, 404);

  const admin = await signIn(demoUsers.administrator.email);
  const headers = { cookie: admin };
  const deniedList = await fetch(secondCompanyUrl, { headers });
  assert.equal(deniedList.status, 404);
  assert.deepEqual(await deniedList.json(), { code: 'company_not_found' });
  const deniedDetail = await fetch(`${firstCompanyUrl}/${outsideMember}`, { headers });
  assert.equal(deniedDetail.status, 404);
  assert.deepEqual(await deniedDetail.json(), { code: 'user_not_found' });
  assert.equal((await fetch(`${secondCompanyUrl}/${outsideMember}`, { headers })).status, 404);

  const central = await signIn(demoUsers.shared.email);
  const centralHeaders = { cookie: central };
  assert.equal((await fetch(`${firstCompanyUrl}/${ownMember}`, { headers: centralHeaders })).status, 200);
  assert.equal((await fetch(`${secondCompanyUrl}/${outsideMember}`, { headers: centralHeaders })).status, 200);
  assert.equal((await fetch(`${secondCompanyUrl}/${ownMember}`, { headers: centralHeaders })).status, 404);
});

/**
 * Comprueba que una sesión vencida pierde acceso a la identidad y a las rutas privadas.
 */
test('rechaza una sesión vencida', async () => {
  assert.ok(database);
  const cookie = await signIn(demoUsers.administrator.email);
  const headers = { cookie };
  assert.equal((await fetch(`${baseUrl}/session`, { headers })).status, 200);
  await database.query("UPDATE sessions SET expires_at = CURRENT_TIMESTAMP - INTERVAL '1 second' WHERE user_id = $1",
    [demoUsers.administrator.id]);
  assert.equal((await fetch(`${baseUrl}/session`, { headers })).status, 401);
  assert.equal((await fetch(`${baseUrl}/companies/${company}/users`, { headers })).status, 401);
});
