# Consola de tenants para pruebas

## Qué verá el superadministrador
- Una nueva opción **Tenants** y pantalla **P-80**, visible únicamente para el superadministrador.
- Lista de organizaciones con responsable, usuarios, cuentas, invitaciones pendientes, estado y fin de prueba.
- Alta de un tenant con nombre, sector, fecha de fin y datos del responsable; la aplicación enviará su invitación.
- Edición de datos y vencimiento, suspensión y reactivación; ninguna acción borra información.
- Búsqueda y filtros para distinguir pruebas activas, suspendidas y vencidas.

## Seguridad y datos
- Crear un rol global independiente en una tabla protegida; los administradores de cada organización no heredan este permiso.
- Autorizar cada consulta y cambio también en el servidor y en funciones de base de datos, no solo ocultando el menú.
- Mantener el aislamiento actual: cada responsable administrará únicamente usuarios y contenido de su propio tenant.
- Designar a `rafael@strata.mx` como superadministrador inicial, sin cambiar su acceso ni contraseña.
- Suspender un tenant impedirá el acceso de sus usuarios; reactivarlo restaurará el acceso sin alterar sus datos.

## Verificación
- Añadir pruebas de validación y permisos de presentación.
- Comprobar en la app que Rafael puede abrir P-80 y que un administrador normal no puede.
- Crear un tenant ficticio, editarlo, suspenderlo y reactivarlo; no enviar invitaciones reales a clientes sin sus datos.
