# Sistema de gestión de canchas sintéticas

Proyecto de ADSO (SENA) con tres plataformas que comparten una sola API y una sola base de datos.

| Carpeta | Contenido | Estado |
|---|---|---|
| `api/` | API REST (Node.js + Express + PostgreSQL) | Login, canchas, reservas, pagos, asistencia con QR, inventario, ventas, caja, reportes, tarifas y usuarios (API completa) |
| `web/` | Aplicación web para clientes (React): pizarra de horas, reserva, pago con Wompi, QR, tienda y pedidos | Lista para probar |
| `escritorio/` | Aplicación de escritorio para recepción y administración (Electron) | Pendiente |
| `movil/` | Aplicación móvil para clientes y encargados (React Native) | Pendiente |

## Requisitos

- Node.js 20 o superior
- PostgreSQL 14 o superior (con pgAdmin si quieres interfaz gráfica)
- Git
- VS Code con la extensión **REST Client** (para probar la API con `api/pruebas.http`)

## Puesta en marcha de la API

1. Crea la base de datos `canchas` y carga el esquema. Desde pgAdmin: clic derecho en la base, **Query Tool**, abre `api/database/schema.sql` y pulsa Play. Desde cmd (Windows):

   ```
   "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -d canchas -f database\schema.sql
   ```

2. Configura las variables de entorno:

   ```
   cd api
   copy .env.example .env
   notepad .env
   ```

   Pon tu clave de PostgreSQL en `DATABASE_URL` y una frase larga y secreta en `JWT_SECRET`.

3. Instala dependencias, carga los datos de demostración y arranca:

   ```
   npm install
   npm run seed
   npm run dev
   ```

   Verás `API escuchando en http://localhost:3000`. Comprueba en el navegador: <http://localhost:3000/api/salud>.

   El `seed` crea tres usuarios de prueba (**cambia estas contraseñas antes de desplegar**):

   | Rol | Correo | Contraseña |
   |---|---|---|
   | Administrador | `admin@canchas.local` | `Admin12345` |
   | Recepcionista | `recepcion@canchas.local` | `Clave12345` |
   | Encargado | `encargado@canchas.local` | `Clave12345` |

   Además crea dos canchas con tarifas de ejemplo (diurna 6:00 a 18:00 a 60000 y nocturna 18:00 a 23:00 a 80000, por hora) y 9 productos de la tienda en las categorías Bebidas, Snacks y Alquiler. Se puede ejecutar varias veces sin duplicar nada.

4. Prueba la API en VS Code con **Send Request**, de arriba hacia abajo y **una sola vez cada petición** (cada título dice qué código debe responder):

   - `api/pruebas.http`: reservas, pagos y asistencia con QR (30 pasos).
   - `api/pruebas-caja.http`: inventario, ventas y cierre de caja (29 pasos; necesita los productos del seed).
   - `api/pruebas-reportes.http`: reportes del administrador (11 pasos; haz antes las partes 1 y 2 para que haya datos).
   - `api/pruebas-usuarios-tarifas.http`: tarifas y usuarios del administrador (39 pasos; revisa `@fecha` y `@correoNuevo`).
   - `api/pruebas-pedidos.http`: tienda y pedidos durante la reserva (26 pasos; revisa `@hoy`, `@horaInicio` y `@horaFin`).

   Revisa las fechas `@fecha` y `@hoy` de la primera parte antes de empezar.

Si ya tenías la base de datos creada con una versión anterior, no necesitas recrearla: al arrancar, la API agrega sola la columna `caja_id` de la tabla `pagos` y los índices nuevos.

## Endpoints

| Método | Ruta | Quién | Qué hace |
|---|---|---|---|
| GET | `/api/salud` | Público | Comprueba que la API responde |
| POST | `/api/auth/registro` | Público | Registra un cliente (exige `acepta_politicas: true`) |
| POST | `/api/auth/login` | Público | Devuelve un token JWT |
| GET | `/api/auth/perfil` | Autenticado | Datos del usuario actual |
| PATCH | `/api/auth/contrasena` | Autenticado | Cambia la propia contraseña |
| GET | `/api/canchas` | Público | Lista canchas activas |
| GET | `/api/canchas/:id/disponibilidad?fecha=YYYY-MM-DD` | Público | Franjas ocupadas del día |
| POST | `/api/canchas` | Administrador | Crea una cancha |
| PUT | `/api/canchas/:id` | Administrador | Edita o desactiva una cancha |
| GET | `/api/canchas/:id/tarifas` | Público | Tarifas de una cancha por día y franja |
| POST | `/api/canchas/:id/tarifas` | Administrador | Crea una franja para uno o varios días a la vez |
| PUT | `/api/tarifas/:id` | Administrador | Cambia día, horario o valor de una franja |
| DELETE | `/api/tarifas/:id` | Administrador | Elimina una franja |
| GET | `/api/reservas?fecha=&estado=&cancha_id=&buscar=` | Recepción, admin | Agenda general: todas las reservas con cliente, cancha y lo pagado |
| POST | `/api/reservas` | Cliente, recepción, admin | Crea una reserva (calcula el valor y valida cruces) |
| GET | `/api/reservas/mias` | Autenticado | Historial de reservas del usuario |
| PATCH | `/api/reservas/:id/cancelar` | Cliente (con más de 24 h), recepción, admin | Cancela una reserva |
| PATCH | `/api/reservas/:id/confirmar` | Recepción, admin | Confirmación manual excepcional |
| POST | `/api/pagos` | Cliente (en línea), recepción y admin (en caja) | Registra o inicia un pago |
| GET | `/api/pagos/reserva/:id` | Dueño de la reserva, recepción, admin | Pagos y saldo de una reserva |
| POST | `/api/pagos/webhook/wompi` | Wompi (público, firmado) | Recibe el resultado de un pago en línea |
| POST | `/api/pagos/:id/simular` | Dueño del pago, personal (solo desarrollo) | Aprueba un pago sin pasar por Wompi |
| POST | `/api/asistencias/qr` | Encargado, recepción, admin | Registra la asistencia leyendo el QR |
| POST | `/api/asistencias/inasistencia` | Recepción, admin | Registra que el cliente no llegó |
| GET | `/api/productos/catalogo` | Público | La tienda: productos con categoría, precio y si hay disponibles |
| GET | `/api/productos/categorias` | Público | Las categorías permitidas |
| GET | `/api/productos?nombre=` | Recepción, admin | Lista el inventario; con `nombre` busca un producto exacto |
| POST | `/api/productos` | Administrador | Crea un producto |
| PUT | `/api/productos/:id` | Administrador | Cambia nombre o precio |
| PATCH | `/api/productos/:id/stock` | Recepción, admin | Suma o resta unidades al stock |
| DELETE | `/api/productos/:id` | Administrador | Elimina un producto sin ventas |
| POST | `/api/cajas/abrir` | Recepción, admin | Abre la caja del turno con una base de efectivo |
| GET | `/api/cajas/actual` | Recepción, admin | Resumen de la caja abierta |
| POST | `/api/cajas/cerrar` | Recepción, admin | Cierra la caja y calcula la diferencia |
| GET | `/api/cajas` | Recepción (las suyas), admin (todas) | Historial de cajas |
| GET | `/api/cajas/:id/resumen` | Dueño de la caja, admin | Resumen de una caja |
| POST | `/api/ventas` | Recepción, admin | Registra una venta de productos y descuenta el stock |
| GET | `/api/ventas` | Recepción, admin | Ventas de la caja abierta (o de `?caja_id=`) |
| GET | `/api/ventas/:id` | Quien la hizo, admin | Detalle de una venta |
| POST | `/api/pedidos` | Cliente (su reserva), recepción, admin | Pide productos durante una reserva confirmada de hoy |
| GET | `/api/pedidos/mios` | Autenticado | Mis pedidos con su estado |
| GET | `/api/pedidos?estado=` | Recepción, admin | Pedidos pendientes, entregados o cancelados |
| PATCH | `/api/pedidos/:id/entregar` | Recepción, admin | Entrega el pedido y lo cobra en la caja abierta |
| PATCH | `/api/pedidos/:id/cancelar` | Dueño del pedido, recepción, admin | Cancela un pedido pendiente y devuelve el stock |
| GET | `/api/reportes/resumen` | Administrador | Panorama del día: reservas, asistencias, ingresos, cajas abiertas y stock bajo |
| GET | `/api/reportes/ocupacion?desde=&hasta=` | Administrador | Horas reservadas frente a horas disponibles de cada cancha |
| GET | `/api/reportes/ingresos?desde=&hasta=` | Administrador | Ingresos por método de pago, ventas y detalle por día |
| GET | `/api/reportes/clientes-frecuentes?desde=&hasta=&limite=` | Administrador | Clientes con más reservas, su valor y sus inasistencias |
| GET | `/api/usuarios/roles` | Administrador | Lista los roles |
| GET | `/api/usuarios?rol=&estado=&buscar=&pagina=&limite=` | Administrador | Lista y busca usuarios |
| POST | `/api/usuarios` | Administrador | Crea un usuario con cualquier rol (personal incluido) |
| PUT | `/api/usuarios/:id` | Administrador | Cambia nombre, teléfono o rol |
| PATCH | `/api/usuarios/:id/estado` | Administrador | Desactiva o reactiva una cuenta |
| PATCH | `/api/usuarios/:id/contrasena` | Administrador | Restablece la contraseña de un usuario |

Las rutas protegidas piden el encabezado `Authorization: Bearer <token>`.

## Reglas de negocio implementadas

- **Cruces de horario:** los controla la base de datos con una restricción `EXCLUDE`; la API traduce el error a una respuesta `409`.
- **Valor de la reserva:** tarifa por hora de la franja (día de la semana y hora de inicio) multiplicada por las horas reservadas.
- **Confirmación por abono:** la reserva queda `pendiente` hasta que lo pagado llegue al `ABONO_MINIMO` (50 % por defecto); entonces pasa a `confirmada` y recibe su código QR.
- **Liberación automática:** una reserva `pendiente` sin ningún pago aprobado se cancela a los `RESERVA_MINUTOS_PENDIENTE` (15 por defecto) y el horario vuelve a quedar libre.
- **Cancelación:** el cliente solo cancela con más de 24 horas de anticipación; recepción y administración pueden cancelar siempre.
- **Asistencia:** el QR solo sirve el día de la reserva y una sola vez. La inasistencia solo se registra cuando la reserva ya terminó.
- **Bloqueo:** tres inasistencias seguidas impiden que el cliente reserve en línea; recepción sí puede reservarle.
- **Caja:** cada usuario de recepción o administración tiene como máximo una caja abierta. Los pagos recibidos en el mostrador y las ventas de productos solo se registran con la caja abierta y quedan asociados a ella.
- **Cierre de caja:** `efectivo esperado = base inicial + pagos de reservas en efectivo + ventas de productos`. Al cerrar se puede indicar el monto contado; la diferencia (sobrante o faltante) queda registrada. Los pagos en línea no entran al efectivo. Las ventas de productos se consideran en efectivo.
- **Productos:** cada producto tiene un nombre único (sin importar mayúsculas ni espacios) y una categoría de una lista fija: Bebidas, Snacks, Alquiler u Otros. Ambas reglas las garantiza la base de datos, no solo la API. Al arrancar, la API unifica los productos repetidos que haya en una base antigua (suma el stock y conserva las ventas y pedidos) y pasa las categorías no válidas a "Otros".
- **Inventario:** el stock nunca queda en negativo; las ventas simultáneas se serializan para no vender dos veces la última unidad. Un producto con ventas no se puede eliminar (se deja con stock 0).
- **Reportes:** solo el administrador. Sin fechas usan el mes en curso y el rango máximo es de 366 días. La ocupación cuenta las reservas `confirmada` y `finalizada` sobre las horas que cubren las tarifas de cada cancha (una cancha sin tarifas aparece con 0 horas disponibles). Los ingresos suman los pagos aprobados por su fecha de pago y las ventas por su fecha de venta.
- **Pedidos de productos:** el cliente pide durante su reserva (debe estar `confirmada`, ser de hoy y no haber terminado). Al pedir se aparta el stock; si el pedido se cancela, se devuelve. Se paga en la cancha: al entregarlo, recepción lo cobra y el pedido genera una venta en su caja abierta, así que entra al cierre de caja y a los reportes. La tienda agrupa los productos por categoría.
- **Tarifas:** el valor es por hora y depende de la cancha, el día (1 = lunes ... 7 = domingo) y la franja. Dos franjas de la misma cancha y el mismo día no pueden cruzarse (lo garantiza la base de datos); si una petición con varios días choca en alguno, no se guarda ninguno. Cambiar una tarifa no altera las reservas ya hechas, que conservan su valor. Una cancha sin tarifas no se puede reservar.
- **Usuarios:** el administrador crea personal y desactiva cuentas. En cada petición la API consulta la base de datos, así que un usuario desactivado pierde el acceso de inmediato (aunque su token no haya vencido) y un cambio de rol se aplica en la siguiente petición. Un administrador no puede desactivarse ni quitarse su propio rol.
- **Seguridad:** contraseñas cifradas con bcrypt, sesión con JWT y verificación de rol en cada ruta.
- **Contraseñas:** mínimo 8 caracteres, con al menos una mayúscula y un número (registro, cambio y restablecimiento).
- **Bloqueo de cuenta:** tras `LOGIN_MAX_INTENTOS` (5) intentos fallidos seguidos, la cuenta se bloquea `LOGIN_BLOQUEO_MINUTOS` (15) minutos y la API responde 429.
- **Datos personales (Ley 1581 de 2012):** el registro exige aceptar la política de tratamiento de datos y guarda la fecha, hora e IP de la aceptación. El texto de `web/src/pages/PoliticaDatos.jsx` es un borrador: complétalo con los datos reales del negocio.
- **CORS:** en producción define `CORS_ORIGENES` en el `.env` con las direcciones autorizadas.

## Pagos en línea con Wompi

El flujo es:

1. El cliente llama a `POST /api/pagos` con un método en línea (`tarjeta`, `pse` o `nequi`). El pago queda `pendiente` y la API devuelve los datos del widget de Wompi: llave pública, referencia, monto en centavos y la **firma de integridad**, calculada en el servidor con SHA-256 sobre referencia, monto, moneda y el secreto de integridad.
2. La aplicación web o móvil abre el widget de Wompi con esos datos.
3. Cuando el pago termina, Wompi llama a `POST /api/pagos/webhook/wompi`. La API valida el checksum del evento (SHA-256 de los valores de `signature.properties`, el `timestamp` y el secreto de eventos), comprueba que el monto coincida y aprueba o rechaza el pago. Los eventos repetidos no se procesan dos veces.

Para usarlo con Wompi real necesitas una cuenta en [wompi.com](https://wompi.com), copiar las tres llaves del ambiente de **pruebas** (pública, secreto de integridad y secreto de eventos) en el `.env`, y registrar en el panel de Wompi la URL de eventos de tu API (debe ser pública; en desarrollo puedes usar un túnel como ngrok).

**Importante:** esta parte se probó localmente con eventos firmados por nosotros según la documentación oficial de Wompi, pero no contra el ambiente de pruebas de Wompi. Haz una compra de prueba con sus tarjetas de sandbox antes de darla por terminada.

Mientras no tengas las llaves, usa `POST /api/pagos/:id/simular` (requiere `WOMPI_SIMULAR=true` en el `.env`). Esa ruta no existe cuando `NODE_ENV=production`.

## Estructura de la API

```
api/
├── database/schema.sql        Esquema de la base de datos
├── pruebas.http               Peticiones de ejemplo: reservas, pagos y QR (REST Client)
├── pruebas-caja.http          Peticiones de ejemplo: inventario, ventas y caja
├── pruebas-reportes.http      Peticiones de ejemplo: reportes del administrador
├── pruebas-usuarios-tarifas.http  Peticiones de ejemplo: tarifas y usuarios
├── pruebas-pedidos.http       Peticiones de ejemplo: tienda y pedidos
└── src/
    ├── server.js              Arranque
    ├── app.js                 Configuración de Express y rutas
    ├── config/db.js           Conexión a PostgreSQL
    ├── middlewares/           Autenticación, roles y manejo de errores
    ├── routes/                Rutas por módulo
    ├── controllers/           Lógica de cada módulo
    ├── jobs/                  Tareas programadas (liberar reservas vencidas)
    ├── utils/                 Funciones de apoyo (fechas)
    └── scripts/seed.js        Datos de demostración
```

## Aplicación web

La aplicación web de los clientes está en la carpeta `web`. Para ejecutarla, con la API encendida: `cd web`, `npm install` y `npm run dev`, y abre <http://localhost:5173>. Los detalles están en `web/README.md`.

## Pendiente en la API

1. Que el personal de campo (rol encargado) vea y entregue pedidos desde la aplicación móvil.
2. Recuperación de contraseña y recordatorios de reserva por correo (requiere un servicio de envío).
3. Reembolsos cuando llega un pago aprobado sobre una reserva ya cancelada (hoy solo queda un aviso en el log).
4. Anulación de ventas de productos (devolver el stock) y método de pago en las ventas.
5. Pagos reales con Wompi (hoy se prueban con la simulación y con eventos firmados localmente).

## Subir el proyecto a GitHub

```
git init
git add .
git commit -m "API: reservas, pagos, asistencia, inventario, ventas y caja"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/canchas-sinteticas.git
git push -u origin main
```

El archivo `.env` está en `.gitignore`: nunca subas tus claves al repositorio.
