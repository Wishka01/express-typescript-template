# Perfil base de backend Express y TypeScript

Revisión 2. Aprobada el 13 de diciembre de 2026.

## Estructura de módulos

Organizar el backend por funcionalidad bajo `src/modules/<módulo>/`. Los módulos de API con persistencia tienen las siguientes cinco capas. Aplicar D01 y mantener el servicio aunque inicialmente delegue una operación.

| Archivo | Responsabilidad |
| --- | --- |
| `<módulo>.models.ts` | Declara entradas, modelos, proyecciones públicas y resultados compartidos. Explicita la proyección pública cuando el modelo interno contiene atributos privados. |
| `<módulo>.router.ts` | Registra rutas, métodos, middleware y handlers de controlador. |
| `<módulo>.controller.ts` | Interpreta y valida cuerpo, parámetros y contexto de la solicitud. Invoca al servicio y traduce sus resultados al contrato HTTP. |
| `<módulo>.service.ts` | Aplica reglas de negocio, valida las condiciones de dominio y orquesta las operaciones. Expresa los rechazos esperables con resultados tipados conforme a D05 y D23. |
| `<módulo>.repository.ts` | Encapsula el acceso a persistencia, las consultas parametrizadas y el mapeo de datos. Conserva los tipos de fila de uso exclusivo y aplica el alcance requerido al consultar o modificar datos. |

Componer e inyectar las dependencias al crear la aplicación. El router delega al controlador, el controlador al servicio y el servicio al repositorio. Cuando varios routers requieran el mismo middleware, componerlo en la aplicación y pasarlo como dependencia. Aplicar D04–D07 para distinguir la validación de transporte, las reglas de dominio y la presentación de fallas técnicas.

## Módulos comunes

- **Auth.** Concentrar la autenticación y el ciclo de sesión. Al reorganizar el módulo, conservar los contratos HTTP adoptados. Cuando la política reemplace una sesión previa, emitir la nueva y revocar la anterior de forma atómica.
- **Log.** Definir contratos tipados con los datos mínimos para cada evento. Elegir por evento cómo afecta a la operación principal una falla de registro. Si sigue adelante, dejar evidencia técnica del fallo. El producto define el alcance, acceso y retención de una auditoría obligatoria.
- **General.** Compartir contratos y validaciones que utilicen flujos reales. Definir los valores iniciales y los máximos de paginación según el producto. Incorporar rutas o persistencia cuando el módulo las necesite.
- **User.** En un SaaS multiempresa, distinguir la identidad global de su membresía local. Aplicar empresa y rol en la consulta que obtiene los datos y devolver una proyección pública de la membresía. Verificar el acceso ajeno, los roles sin permiso y una identidad con membresías en dos empresas.

## TypeScript y JSDoc

Usar TypeScript estricto y separar pasos lógicos conforme a D24. Aplicar D03 a todas las funciones propias, incluidos métodos, constructores, funciones auxiliares y callbacks del código y sus pruebas. Usar JSDoc en español, con `/**` en una línea propia y la descripción del rol en la siguiente. Agregar un `@param` por parámetro y `@return`, en singular, cuando la función devuelva un valor.

## Migraciones

Versionar las migraciones de forma incremental y conservar las ya aplicadas. Verificar instalación limpia, actualización con datos existentes y reejecución. Si el despliegue admite migradores simultáneos, verificar también que la concurrencia produzca un estado coherente.

## Verificación

Ejecutar la comprobación de tipos y las pruebas pertinentes del backend. En refactorizaciones estructurales, verificar el contrato HTTP y el comportamiento de persistencia con los controles existentes y comprobaciones puntuales de los límites que cambiaron. Revisar el árbol, la dirección de las dependencias y el contenido de JSDoc. Registrar el motor de persistencia, el alcance comprobado y los límites del ensayo.
