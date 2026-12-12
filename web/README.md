# Aplicación web para clientes

Aplicación en React para que los clientes vean las canchas, elijan una hora libre, reserven, paguen con Wompi, muestren su código QR al llegar y pidan bebidas y otros productos durante su partido. Consume la API de la carpeta `../api`.

## Cómo ejecutarla

Con la API encendida (`npm run dev` en la carpeta `api`):

```
cd web
npm install
npm run dev
```

Abre <http://localhost:5173>.

Otros comandos:

| Comando | Qué hace |
|---|---|
| `npm run build` | Genera la versión final en la carpeta `dist` |
| `npm run preview` | Muestra esa versión final en el navegador |
| `npm test` | Pruebas unitarias de la lógica de horarios (no necesitan la API) |
| `npm run test:integracion` | Recorre la aplicación completa contra la API real (ver abajo) |

## Configuración opcional

Copia `.env.example` como `.env` si necesitas cambiar algo, y reinicia `npm run dev`:

- `VITE_API_URL`: dirección de la API (por defecto `http://localhost:3000/api`).
- `VITE_NOMBRE_NEGOCIO`: nombre que se muestra arriba.
- `VITE_ABONO_MINIMO`: debe coincidir con `ABONO_MINIMO` del `.env` de la API.

## Pantallas

| Dirección | Pantalla |
|---|---|
| `/` | Marcador del día, la pizarra con todas las canchas y sus horas libres, filtro por tipo de cancha y las próximas horas libres de cada una |
| `/tienda` | Los productos por categoría, con lo agotado y lo que queda poco (pública) |
| `/canchas/:id` | Horas de una cancha, precios de la semana y el resumen de la reserva |
| `/entrar` y `/crear-cuenta` | Sesión del cliente |
| `/mis-reservas` | Próximas y anteriores: pagar, cancelar, mostrar el código QR, invitar al equipo por WhatsApp y pedir productos |
| `/pago/resultado/:id` | A donde vuelve Wompi; consulta el estado del pago |

## Cómo funciona el pago

1. El cliente reserva; la reserva queda `pendiente` y se abre la ventana de pago.
2. Elige el medio y si paga el saldo completo o solo el abono mínimo. La aplicación llama a `POST /api/pagos`.
3. La API devuelve los datos del Web Checkout de Wompi, con la firma de integridad calculada en el servidor. La aplicación lleva al cliente a `https://checkout.wompi.co/p/` con esos datos.
4. Wompi avisa el resultado a la API (webhook) y devuelve al cliente a `/pago/resultado/:id`, que consulta la reserva cada 4 segundos hasta ver el resultado.

Mientras no tengas las llaves de Wompi en el `.env` de la API, la ventana de pago te avisa que el pago en línea no está activado y, **solo en desarrollo** (`npm run dev`), ofrece un botón para simular la aprobación. Ese botón no existe en la versión final (`npm run build`).

Limitaciones que debes conocer:

- Wompi solo puede avisar a una dirección pública. En tu computador el webhook no llega, así que la confirmación automática se prueba con la simulación, o con un túnel como ngrok.
- La dirección de retorno que se envía a Wompi es la de la página (`localhost:5173` en desarrollo). Verifica en el panel de Wompi si acepta direcciones locales en su ambiente de pruebas.

## Pedidos de productos

El día de su reserva (confirmada y sin terminar), el cliente toca **Pedir productos** en Mis reservas, elige cantidades y envía el pedido. Ve su estado (en preparación, entregado o cancelado) y puede cancelarlo mientras esté en preparación. Recepción lo entrega y lo cobra desde su caja, a través de la API (`/api/pedidos`); la pantalla de recepción llegará con la aplicación de escritorio.

## Pruebas

- **Unitarias** (`npm test`): la lógica que decide qué horas se pueden reservar y cuánto cuestan (franjas, horas ocupadas, horas que ya pasaron, duración máxima, total), el mensaje de WhatsApp y la agrupación de productos.
- **De integración** (`npm run test:integracion`): recorridos completos contra la API real: inicio con marcador y filtros, sesión, recorrido de reserva, pago, QR, WhatsApp, cancelación, abono mínimo, varias horas, la hora que otra persona toma mientras decides, la tienda y los pedidos. Necesitan la API encendida con los datos de demostración y, en su `.env`, `WOMPI_SIMULAR=true`, `WOMPI_PUBLIC_KEY=pub_test_abc123` y `WOMPI_INTEGRITY_SECRET=test_integrity_xyz`. Crean usuarios y reservas, así que conviene usar una base de datos de pruebas.

## Estructura

```
web/
├── index.html
├── vite.config.js
├── src/
│   ├── main.jsx          Arranque
│   ├── App.jsx           Rutas
│   ├── api.js            Llamadas a la API
│   ├── config.js         Variables de configuración
│   ├── styles.css        Estilos
│   ├── auth/             Sesión del usuario
│   ├── lib/              Horarios, fechas, dinero y enlace de Wompi
│   ├── components/       Pizarra, ventana modal, avisos...
│   └── pages/            Un archivo por pantalla
└── tests/
    ├── unit/
    └── integracion/
```
