# Cambios de esta versión

Correcciones hechas a partir de la revisión de requerimientos.

## Escritorio
- Caja: las rutas ahora son `/cajas/...` (antes `/caja/...`, que no existen en la API) y el cierre envía `monto_contado` (antes `monto_final`, que la API ignoraba). El historial muestra el monto contado.
- Usuarios: restablecer contraseña usa `/usuarios/:id/contrasena` (antes `/clave`).
- Agenda de reservas: recepción y administración ven todas las reservas (`GET /api/reservas`), con filtro por fecha. Antes solo veían las propias.
- Canchas: el botón activar/desactivar ahora sí desactiva (antes siempre enviaba "activa").
- La dirección de la API se configura con `VITE_API_URL` (ver `escritorio/.env.example`).

## API
- Nuevo `GET /api/reservas` (recepción y administrador) con filtros `fecha`, `estado`, `cancha_id` y `buscar`.
- Contraseñas: mínimo 8 caracteres, una mayúscula y un número (`utils/contrasena.js`) en registro, cambio, creación por el administrador y restablecimiento.
- Bloqueo de la cuenta tras 5 intentos fallidos (15 minutos), configurable en el `.env`.
- Registro: exige `acepta_politicas: true` y guarda fecha, hora e IP de la aceptación (Ley 1581 de 2012).
- CORS limitado por `CORS_ORIGENES` (si queda vacío, permite todo; solo para desarrollo).
- Columnas nuevas en `usuarios` (se agregan solas al arrancar la API y están en `schema.sql`).

## Web
- Registro: valida la nueva regla de contraseña y tiene casilla para aceptar la política de datos, con la página `/politica-de-datos` (texto borrador).
- Pruebas de integración y archivos `.http` actualizados a la nueva regla.

## Seguridad: haz esto antes de publicar
- Se quitó `api/.env` del paquete. Si ya subiste ese archivo o lo compartiste, cambia `JWT_SECRET`, la clave de PostgreSQL y las llaves de Wompi.
- Cambia las contraseñas de demostración del `seed` y pon `WOMPI_SIMULAR=false`.
