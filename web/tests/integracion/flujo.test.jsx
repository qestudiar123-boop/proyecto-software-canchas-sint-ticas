// Pruebas de integración: recorren la aplicación web completa contra la API real.
// Requisitos: la API encendida en http://localhost:3000 (npm run dev en la carpeta api),
// con los datos de demostración (npm run seed) y estas variables en el .env de la API:
//   WOMPI_SIMULAR=true
//   WOMPI_PUBLIC_KEY=pub_test_abc123
//   WOMPI_INTEGRITY_SECRET=test_integrity_xyz
// (son llaves inventadas solo para probar; las de verdad las entrega Wompi).
// Conviene correrlas con una base de datos de pruebas, porque crean usuarios y reservas.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '../../src/App.jsx';
import { AuthProvider } from '../../src/auth/AuthContext.jsx';
import { navegador } from '../../src/lib/wompi.js';
import { hoyLocal, sumarDias } from '../../src/lib/fechas.js';

const API = 'http://localhost:3000/api';
const FUTURA = sumarDias(hoyLocal(), 25);

const aplicacion = (ruta) =>
  render(
    <MemoryRouter initialEntries={[ruta]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );

const correoNuevo = () => `prueba${Date.now()}${Math.floor(Math.random() * 10000)}@test.com`;
const json = { 'Content-Type': 'application/json' };

async function usuarioPorApi(correo) {
  await fetch(`${API}/auth/registro`, {
    method: 'POST',
    headers: json,
    body: JSON.stringify({ nombre: 'Otro Jugador', correo, contrasena: 'Clave12345', acepta_politicas: true }),
  });
  const r = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: json,
    body: JSON.stringify({ correo, contrasena: 'Clave12345' }),
  });
  return (await r.json()).token;
}

const conSesion = (token) => localStorage.setItem('canchas.token', token);
const autorizado = (token) => ({ ...json, Authorization: `Bearer ${token}` });

afterEach(() => vi.restoreAllMocks());

describe('Inicio', () => {
  it('muestra la pizarra con las canchas y sus horas libres, y los precios', async () => {
    aplicacion(`/?fecha=${FUTURA}`);
    expect(await screen.findByRole('heading', { level: 1, name: 'Reserva tu cancha' })).toBeInTheDocument();
    const marcador = await screen.findByRole('group', { name: 'Resumen del día' });
    expect(within(marcador).getByText(/diciembre|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre/)).toBeInTheDocument();

    const pizarra = await screen.findByRole('region', { name: 'Disponibilidad por hora' });
    expect(within(pizarra).getByRole('rowheader', { name: 'Cancha 1' })).toBeInTheDocument();
    expect(within(pizarra).getByRole('rowheader', { name: 'Cancha 2' })).toBeInTheDocument();
    // de 06:00 a 23:00 hay 17 horas libres en un día futuro sin reservas
    expect(within(pizarra).getAllByRole('link', { name: /Cancha 1, .*libre/ })).toHaveLength(17);

    expect(screen.getAllByText(/Desde .*60\.000 la hora/).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: 'Ver horarios y reservar' })).toHaveLength(2);
  });

  it('muestra "Hoy" en el marcador cuando no hay fecha en la dirección', async () => {
    aplicacion('/');
    const marcador = await screen.findByRole('group', { name: 'Resumen del día' });
    expect(within(marcador).getByText('Hoy')).toBeInTheDocument();
  });

  it('el marcador cuenta las horas libres y las tarjetas ofrecen las próximas horas de cada cancha', async () => {
    aplicacion(`/?fecha=${FUTURA}`);
    const marcador = await screen.findByRole('group', { name: 'Resumen del día' });
    // dos canchas con 17 horas libres cada una un día futuro sin reservas
    await waitFor(() => expect(within(marcador).getByText('34')).toBeInTheDocument());
    expect(within(marcador).getByText('2')).toBeInTheDocument();
    const primera = await screen.findByRole('link', { name: 'Cancha 1, reservar a las 06:00' });
    expect(primera).toHaveAttribute('href', expect.stringContaining('hora=06:00'));
    expect(screen.getAllByRole('link', { name: /Cancha 1, reservar a las/ })).toHaveLength(4);
  });

  it('filtra por tipo de cancha', async () => {
    const user = userEvent.setup();
    aplicacion(`/?fecha=${FUTURA}`);
    const pizarra = await screen.findByRole('region', { name: 'Disponibilidad por hora' });
    expect(within(pizarra).getByRole('rowheader', { name: 'Cancha 2' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Fútbol 5' }));
    await waitFor(() => expect(within(screen.getByRole('region', { name: 'Disponibilidad por hora' })).queryByRole('rowheader', { name: 'Cancha 2' })).toBeNull());
    expect(within(screen.getByRole('region', { name: 'Disponibilidad por hora' })).getByRole('rowheader', { name: 'Cancha 1' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Todas' }));
    expect(await screen.findByRole('rowheader', { name: 'Cancha 2' })).toBeInTheDocument();
  });
});

describe('Cuenta y sesión', () => {
  it('una ruta privada sin sesión manda a entrar', async () => {
    aplicacion('/mis-reservas');
    expect(await screen.findByRole('heading', { level: 1, name: 'Entrar' })).toBeInTheDocument();
  });

  it('explica el error con una contraseña incorrecta', async () => {
    const user = userEvent.setup();
    aplicacion('/entrar');
    await user.type(await screen.findByLabelText('Correo'), 'admin@canchas.local');
    await user.type(screen.getByLabelText('Contraseña'), 'incorrecta1');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos');
  });

  it('avisa cuando el correo ya tiene cuenta', async () => {
    const correo = correoNuevo();
    await usuarioPorApi(correo);
    const user = userEvent.setup();
    aplicacion('/crear-cuenta');
    await user.type(await screen.findByLabelText('Nombre completo'), 'Ana Prueba');
    await user.type(screen.getByLabelText('Correo'), correo);
    await user.type(screen.getByLabelText('Contraseña'), 'Clave12345');
    await user.click(screen.getByLabelText(/Acepto la/));
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Ya existe una cuenta con ese correo');
  });

  it('recupera la sesión guardada y permite salir', async () => {
    conSesion(await usuarioPorApi(correoNuevo()));
    const user = userEvent.setup();
    aplicacion('/');
    expect(await screen.findByText(/Hola, Otro/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Salir' }));
    expect(await screen.findByRole('link', { name: 'Entrar' })).toBeInTheDocument();
    expect(localStorage.getItem('canchas.token')).toBeNull();
  });

  it('cierra la sesión sola si la cuenta fue desactivada', async () => {
    const correo = correoNuevo();
    const token = await usuarioPorApi(correo);
    const admin = await (
      await fetch(`${API}/auth/login`, { method: 'POST', headers: json, body: JSON.stringify({ correo: 'admin@canchas.local', contrasena: 'Admin12345' }) })
    ).json();
    const lista = await (await fetch(`${API}/usuarios?buscar=${correo}`, { headers: autorizado(admin.token) })).json();
    await fetch(`${API}/usuarios/${lista.usuarios[0].id}/estado`, {
      method: 'PATCH',
      headers: autorizado(admin.token),
      body: JSON.stringify({ estado: false }),
    });
    conSesion(token);
    aplicacion('/mis-reservas');
    expect(await screen.findByRole('heading', { level: 1, name: 'Entrar' })).toBeInTheDocument();
    expect(localStorage.getItem('canchas.token')).toBeNull();
  });
});

describe('Recorrido completo del cliente', () => {
  it('elige una hora sin sesión, crea la cuenta, reserva, paga, ve su QR y cancela', async () => {
    const irAPago = vi.spyOn(navegador, 'ir').mockImplementation(() => {});
    const user = userEvent.setup();

    // 1. Desde la pizarra de inicio, toca una hora libre
    let app = aplicacion(`/?fecha=${FUTURA}`);
    await user.click(await screen.findByRole('link', { name: /Cancha 1, 10:00 a 11:00, libre/ }));

    // 2. En el detalle, la hora ya quedó elegida con su precio; sin sesión pide entrar
    expect(await screen.findByRole('heading', { level: 1, name: 'Cancha 1' })).toBeInTheDocument();
    const resumen = await screen.findByRole('complementary');
    expect(within(resumen).getByText('10:00 a 11:00')).toBeInTheDocument();
    expect(within(resumen).getByText(/60\.000/, { selector: '.resumen__total' })).toBeInTheDocument();
    await user.click(within(resumen).getByRole('button', { name: 'Entrar para reservar' }));

    // 3. Crea su cuenta y vuelve al mismo detalle con la hora todavía elegida
    await user.click(await screen.findByRole('link', { name: 'Crea una gratis' }));
    await user.type(await screen.findByLabelText('Nombre completo'), 'Camila Jugadora');
    await user.type(screen.getByLabelText('Correo'), correoNuevo());
    await user.type(screen.getByLabelText('Contraseña'), 'Clave12345');
    await user.click(screen.getByLabelText(/Acepto la/));
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Cancha 1' })).toBeInTheDocument();
    expect(await screen.findByText(/Hola, Camila/)).toBeInTheDocument();

    // 4. Reserva: pasa a Mis reservas con la ventana de pago abierta
    await user.click(await screen.findByRole('button', { name: 'Reservar esta hora' }));
    const pago = await screen.findByRole('dialog', { name: 'Pagar tu reserva' });
    expect(await within(pago).findByText(/El saldo completo/)).toBeInTheDocument();

    // 5. Paga: la app arma el enlace a Wompi con el monto en centavos y la firma
    await user.click(within(pago).getByRole('button', { name: /Pagar .*60\.000/ }));
    await waitFor(() => expect(irAPago).toHaveBeenCalledTimes(1));
    const enlace = irAPago.mock.calls[0][0];
    expect(enlace).toContain('https://checkout.wompi.co/p/?');
    expect(enlace).toContain('public-key=pub_test_abc123');
    expect(enlace).toContain('amount-in-cents=6000000');
    expect(enlace).toMatch(/signature:integrity=[0-9a-f]{64}/);
    expect(enlace).toContain(encodeURIComponent(`${window.location.origin}/pago/resultado/`));
    await user.click(within(pago).getByRole('button', { name: 'Ahora no' }));

    // 6. Vuelve de Wompi: la página consulta el estado; en desarrollo se puede simular la aprobación
    const token = localStorage.getItem('canchas.token');
    const reservas = await (await fetch(`${API}/reservas/mias`, { headers: autorizado(token) })).json();
    const reserva = reservas[0];
    app.unmount();
    app = aplicacion(`/pago/resultado/${reserva.id}?id=tx-de-prueba`);
    expect(await screen.findByText(/esperando la confirmación/)).toBeInTheDocument();
    expect(screen.getByText(/tx-de-prueba/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Simular que el pago fue aprobado/ }));
    expect(await screen.findByText(/tu reserva está confirmada/)).toBeInTheDocument();

    // 7. En Mis reservas aparece confirmada con su código QR
    app.unmount();
    app = aplicacion('/mis-reservas');
    expect(await screen.findByText('Confirmada')).toBeInTheDocument();
    await user.click(screen.getByText('Mostrar mi código QR'));
    expect(document.querySelector('.qr svg')).not.toBeNull();

    // 7b. Puede invitar al equipo por WhatsApp
    const whatsapp = screen.getByRole('link', { name: /Invitar al equipo por WhatsApp/ });
    expect(whatsapp.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(decodeURIComponent(whatsapp.getAttribute('href'))).toContain('de 10:00 a 11:00');
    expect(screen.queryByRole('button', { name: 'Agregar al calendario' })).toBeNull();

    // 8. La hora ya aparece ocupada en la pizarra de la cancha
    app.unmount();
    app = aplicacion(`/canchas/1?fecha=${FUTURA}`);
    expect(await screen.findByRole('img', { name: /Cancha 1, 10:00 a 11:00, ocupada/ })).toBeInTheDocument();

    // 9. Cancela con más de 24 horas de anticipación
    app.unmount();
    aplicacion('/mis-reservas');
    await user.click(await screen.findByRole('button', { name: 'Cancelar reserva' }));
    const aviso = await screen.findByRole('dialog', { name: '¿Cancelar esta reserva?' });
    await user.click(within(aviso).getByRole('button', { name: 'Sí, cancelar la reserva' }));
    expect(await screen.findByText(/Cancelaste la reserva/)).toBeInTheDocument();
    expect(await screen.findByText('Cancelada')).toBeInTheDocument();
  });

  it('con el abono mínimo se envía la mitad del valor a Wompi', async () => {
    const irAPago = vi.spyOn(navegador, 'ir').mockImplementation(() => {});
    conSesion(await usuarioPorApi(correoNuevo()));
    const user = userEvent.setup();
    aplicacion(`/canchas/2?fecha=${FUTURA}&hora=11:00`);

    await user.click(await screen.findByRole('button', { name: 'Reservar esta hora' }));
    const pago = await screen.findByRole('dialog', { name: 'Pagar tu reserva' });
    await user.click(await within(pago).findByRole('radio', { name: /abono mínimo/ }));
    await user.click(within(pago).getByRole('button', { name: /Pagar .*30\.000/ }));
    await waitFor(() => expect(irAPago).toHaveBeenCalled());
    expect(irAPago.mock.calls[0][0]).toContain('amount-in-cents=3000000');
  });

  it('permite reservar varias horas seguidas y calcula el total', async () => {
    conSesion(await usuarioPorApi(correoNuevo()));
    const user = userEvent.setup();
    aplicacion(`/canchas/1?fecha=${FUTURA}&hora=14:00`);

    const resumen = await screen.findByRole('complementary');
    await user.selectOptions(await within(resumen).findByLabelText('Duración'), '3');
    expect(within(resumen).getByText('14:00 a 17:00')).toBeInTheDocument();
    expect(within(resumen).getByText(/180\.000/, { selector: '.resumen__total' })).toBeInTheDocument();
  });

  it('si otra persona toma la hora mientras decides, lo explica y actualiza la pizarra', async () => {
    const otro = await usuarioPorApi(correoNuevo());
    conSesion(await usuarioPorApi(correoNuevo()));
    const user = userEvent.setup();
    aplicacion(`/canchas/1?fecha=${FUTURA}&hora=12:00`);
    const boton = await screen.findByRole('button', { name: 'Reservar esta hora' });

    // otra persona reserva esa misma hora un instante antes
    const rival = await fetch(`${API}/reservas`, {
      method: 'POST',
      headers: autorizado(otro),
      body: JSON.stringify({ cancha_id: 1, fecha: FUTURA, hora_inicio: '12:00', hora_fin: '13:00' }),
    });
    expect(rival.status).toBe(201);

    await user.click(boton);
    expect(await screen.findByRole('alert')).toHaveTextContent('Ese horario ya está reservado');
    expect(await screen.findByRole('img', { name: /Cancha 1, 12:00 a 13:00, ocupada/ })).toBeInTheDocument();
  });
});


describe('Tienda y pedidos', () => {
  // Los nombres de producto no se pueden repetir: cada ejecución usa un sufijo propio
  const sufijo = Date.now();
  const ahoraMin = new Date().getHours() * 60 + new Date().getMinutes();
  // La reserva de la prueba es de 22:00 a 23:00 de hoy: solo se puede pedir mientras no haya terminado
  const sinTiempo = ahoraMin >= 22 * 60 + 45;

  async function adminToken() {
    const r = await fetch(`${API}/auth/login`, { method: 'POST', headers: json, body: JSON.stringify({ correo: 'admin@canchas.local', contrasena: 'Admin12345' }) });
    return (await r.json()).token;
  }
  async function crearProducto(token, datos) {
    const r = await fetch(`${API}/productos`, { method: 'POST', headers: autorizado(token), body: JSON.stringify(datos) });
    return (await r.json()).producto;
  }

  it('la tienda es pública, agrupa por categoría y marca lo agotado y lo que queda poco', async () => {
    const admin = await adminToken();
    const gaseosa = `Gaseosa de prueba ${sufijo}`;
    const mani = `Maní de prueba ${sufijo}`;
    const guantes = `Guantes de prueba ${sufijo}`;
    await crearProducto(admin, { nombre: gaseosa, precio: 3500, stock: 30, categoria: 'Bebidas' });
    await crearProducto(admin, { nombre: mani, precio: 1800, stock: 3, categoria: 'Snacks' });
    await crearProducto(admin, { nombre: guantes, precio: 6000, stock: 0, categoria: 'Alquiler' });

    const user = userEvent.setup();
    aplicacion('/tienda');
    expect(await screen.findByRole('heading', { level: 1, name: 'La tienda' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 2, name: 'Bebidas' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Snacks' })).toBeInTheDocument();
    const tarjeta = (nombre) => screen.getByText(nombre).closest('li');
    expect(within(tarjeta(gaseosa)).getByText('Disponible')).toBeInTheDocument();
    expect(within(tarjeta(mani)).getByText('Quedan solo 3')).toBeInTheDocument();
    expect(within(tarjeta(guantes)).getByText('Agotado por ahora')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Entrar para pedir' })).toBeInTheDocument();

    // No existe una categoría genérica y las categorías salen en el orden de la tienda
    expect(screen.queryByRole('heading', { name: 'General' })).toBeNull();
    const filtros = screen.getAllByRole('button', { name: /^(Todo|Bebidas|Snacks|Alquiler|Otros)$/ }).map((b) => b.textContent);
    expect(filtros.indexOf('Bebidas')).toBeLessThan(filtros.indexOf('Snacks'));
    expect(filtros.indexOf('Snacks')).toBeLessThan(filtros.indexOf('Alquiler'));

    await user.click(screen.getByRole('button', { name: 'Snacks' }));
    expect(screen.queryByText(gaseosa)).toBeNull();
    expect(screen.getByText(mani)).toBeInTheDocument();
  });

  it.skipIf(sinTiempo)('pide productos durante la reserva de hoy, ve su estado y puede cancelar el pedido', async () => {
    const admin = await adminToken();
    const nombreAgua = `Agua del pedido ${sufijo}`;
    const agua = await crearProducto(admin, { nombre: nombreAgua, precio: 3000, stock: 20, categoria: 'Bebidas' });
    const token = await usuarioPorApi(correoNuevo());
    conSesion(token);

    // reserva de hoy de 22:00 a 23:00, cobrada en caja por recepción (queda confirmada)
    const recep = await (await fetch(`${API}/auth/login`, { method: 'POST', headers: json, body: JSON.stringify({ correo: 'recepcion@canchas.local', contrasena: 'Clave12345' }) })).json();
    await fetch(`${API}/cajas/abrir`, { method: 'POST', headers: autorizado(recep.token), body: JSON.stringify({ monto_inicial: 0 }) });
    const reserva = await (
      await fetch(`${API}/reservas`, {
        method: 'POST',
        headers: autorizado(token),
        body: JSON.stringify({ cancha_id: 2, fecha: hoyLocal(), hora_inicio: '22:00', hora_fin: '23:00' }),
      })
    ).json();
    const cobro = await fetch(`${API}/pagos`, {
      method: 'POST',
      headers: autorizado(recep.token),
      body: JSON.stringify({ reserva_id: reserva.reserva.id, metodo: 'efectivo' }),
    });
    expect(cobro.status).toBe(201);

    const user = userEvent.setup();
    aplicacion('/mis-reservas');
    await user.click(await screen.findByRole('button', { name: 'Pedir productos' }));
    const ventana = await screen.findByRole('dialog', { name: 'Pide para tu partido' });
    const mas = await within(ventana).findByRole('button', { name: `Agregar una unidad de ${nombreAgua}` });
    await user.click(mas);
    await user.click(mas);
    expect(within(ventana).getByLabelText('Total del pedido')).toHaveTextContent(/6\.000/);
    await user.type(within(ventana).getByLabelText(/Nota para quien te lo lleva/), 'Bien frías');
    await user.click(within(ventana).getByRole('button', { name: 'Hacer el pedido' }));

    const hecho = await screen.findByRole('dialog', { name: 'Pedido enviado' });
    expect(within(hecho).getByText(/Lo pagas en la cancha/)).toBeInTheDocument();
    await user.click(within(hecho).getByRole('button', { name: 'Listo' }));

    // El pedido aparece dentro de la reserva, en preparación
    const lista = await screen.findByRole('list', { name: 'Pedidos de esta reserva' });
    expect(within(lista).getByText('En preparación')).toBeInTheDocument();
    expect(within(lista).getByText(new RegExp(`2 ${nombreAgua}`))).toBeInTheDocument();
    expect(within(lista).getByText(/Nota: Bien frías/)).toBeInTheDocument();

    // Se cancela y el estado cambia
    await user.click(within(lista).getByRole('button', { name: 'Cancelar pedido' }));
    const confirmar = await screen.findByRole('dialog', { name: '¿Cancelar este pedido?' });
    await user.click(within(confirmar).getByRole('button', { name: 'Sí, cancelar el pedido' }));
    expect(await screen.findByText(/Cancelaste el pedido/)).toBeInTheDocument();
    expect(await within(await screen.findByRole('list', { name: 'Pedidos de esta reserva' })).findByText('Cancelado')).toBeInTheDocument();

    // y el producto volvió al inventario (se puede volver a pedir las 20 unidades)
    const catalogo = await (await fetch(`${API}/productos/catalogo`)).json();
    expect(catalogo.find((p) => p.id === agua.id)).toMatchObject({ disponible: true, quedan: null });
  });

  it('no ofrece pedir productos si la reserva es de otro día', async () => {
    conSesion(await usuarioPorApi(correoNuevo()));
    const token = localStorage.getItem('canchas.token');
    const recep = await (await fetch(`${API}/auth/login`, { method: 'POST', headers: json, body: JSON.stringify({ correo: 'recepcion@canchas.local', contrasena: 'Clave12345' }) })).json();
    await fetch(`${API}/cajas/abrir`, { method: 'POST', headers: autorizado(recep.token), body: JSON.stringify({ monto_inicial: 0 }) });
    const r = await (
      await fetch(`${API}/reservas`, {
        method: 'POST',
        headers: autorizado(token),
        body: JSON.stringify({ cancha_id: 1, fecha: FUTURA, hora_inicio: '15:00', hora_fin: '16:00' }),
      })
    ).json();
    await fetch(`${API}/pagos`, { method: 'POST', headers: autorizado(recep.token), body: JSON.stringify({ reserva_id: r.reserva.id, metodo: 'efectivo' }) });

    aplicacion('/mis-reservas');
    expect(await screen.findByText('Confirmada')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pedir productos' })).toBeNull();
  });
});
