# Plantilla Express y TypeScript

Base administrativa con Node.js 24, Express 5, TypeScript estricto y PostgreSQL. Incluye la [revisión 2 del perfil Express/TypeScript del Agentic Framework](.agent-framework/perfiles/perfil-backend-express-typescript.md).

| Módulo | Alcance inicial |
| --- | --- |
| Auth | Inicio, consulta, renovación y cierre de sesión con cookie opaca y persistencia del lado servidor. |
| Log | Bitácora interna de autenticación con eventos tipados. Si falla el registro, deja un diagnóstico y la operación de Auth conserva su resultado. |
| General | Contratos de paginación y validadores de parámetros utilizados por User. |
| User | Listado paginado y detalle de miembros para administradores de la empresa consultada. |

## Probar con datos ficticios

Instalá las dependencias con npm y arrancá la demostración. En PowerShell:

```powershell
npm ci
$env:DEMO_PASSWORD = Read-Host 'Elegí una contraseña de prueba de al menos 8 caracteres'
npm run dev:demo
```

La API usa `http://127.0.0.1:4300/api/v1`. Podés elegir otro puerto con `PORT`. La demostración carga dos empresas en PGlite y descarta sus datos al detener el proceso. Las identidades de prueba usan la contraseña que elegiste para esa ejecución.

| Usuario ficticio | Membresía |
| --- | --- |
| `admin@example.test` | Administra Empresa Norte |
| `member@example.test` | Integra Empresa Norte como miembro |
| `admin-2@example.test` | Administra Empresa Sur |
| `shared@example.test` | Administra ambas empresas |

En otra terminal PowerShell, usá la misma contraseña para iniciar sesión y consultar miembros de Empresa Norte:

```powershell
$password = Read-Host 'Contraseña de prueba'
$body = @{ email = 'admin@example.test'; password = $password } | ConvertTo-Json
$api = 'http://127.0.0.1:4300/api/v1'
Invoke-RestMethod -Method Post -Uri "$api/session" -ContentType 'application/json' -Body $body -SessionVariable demoSession
Invoke-RestMethod -Uri "$api/companies/10000000-0000-4000-8000-000000000001/users" -WebSession $demoSession
Invoke-RestMethod -Method Delete -Uri "$api/session" -WebSession $demoSession
```

## Usar PostgreSQL

1. Copiá `.env.example` a `.env.development` y completá `DATABASE_URL` con la instancia de desarrollo. Definí la misma variable en el entorno de la terminal para aplicar migraciones.
2. Ejecutá `npm run db:migrate` y después `npm run dev`. El servidor comprueba las versiones requeridas y escucha en la interfaz local.
3. Para ejecutar JavaScript compilado, corré `npm run build` y `npm start` con `DATABASE_URL` definida en el entorno. El despliegue necesita `migrations/` junto a `build/`.

El modo PostgreSQL usa cookies `Secure`. Para consumo desde navegador, serví la API detrás de HTTPS y en el mismo origen que el frontend. La carga de usuarios ficticios pertenece exclusivamente a la demostración. Definí el aprovisionamiento de identidades, el modelo de permisos y la política de auditoría al adaptar la plantilla al producto.

## Contrato inicial

Las rutas usan el prefijo `/api/v1`.

| Método y ruta | Respuesta |
| --- | --- |
| `POST /session` | Recibe `email` y `password`. Devuelve `201` con `{ user }` y la cookie. Si se presentó un token previo, la renovación lo revoca al emitir la nueva sesión. |
| `GET /session` | Devuelve `{ user }` con sesión vigente. |
| `DELETE /session` | Revoca la sesión y elimina la cookie con respuesta `204`. |
| `GET /companies/:companyId/users` | Devuelve `{ items, total }`. Acepta `offset` y `limit`, con valores iniciales de 0 y 25 y un límite máximo de 100. |
| `GET /companies/:companyId/users/:userId` | Devuelve `{ user }` con los datos públicos y el rol del miembro en la empresa. |

Las rutas privadas responden `401` si falta una sesión vigente. User verifica la membresía administradora en la consulta y responde `404` para empresas o usuarios fuera del alcance. La bitácora se escribe desde Auth y es de uso interno.

## Verificar y publicar

```sh
npm run check
npm test
npm run build
```

Las pruebas cubren sesión, bitácora, permisos por empresa, paginación, instalación limpia y actualización del esquema. `npm ci` usa el lockfile incluido.

Para publicar la plantilla, subí esta carpeta como repositorio independiente. Cuando esté publicada, registrá su URL y un commit o tag en el Agentic Framework para que las nuevas altas puedan recuperar una revisión identificada.
