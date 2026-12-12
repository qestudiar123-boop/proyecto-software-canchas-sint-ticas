import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '../api.js';
import Aviso from '../components/Aviso.jsx';
import Cargando from '../components/Cargando.jsx';
import EstadoReserva from '../components/EstadoReserva.jsx';
import Modal from '../components/Modal.jsx';
import PagoModal from '../components/PagoModal.jsx';
import PedirModal from '../components/PedirModal.jsx';
import { NOMBRE_NEGOCIO } from '../config.js';
import { pesos } from '../lib/dinero.js';
import { ahoraLocal, fechaLarga, hoyLocal } from '../lib/fechas.js';
import { aMinutos } from '../lib/horarios.js';
import { urlWhatsApp } from '../lib/whatsapp.js';

const ACTIVAS = ['pendiente', 'confirmada'];
const TEXTO_PEDIDO = { pendiente: 'En preparación', entregado: 'Entregado', cancelado: 'Cancelado' };

function Pedido({ pedido, onCancelar }) {
  return (
    <li>
      <div>
        <p>
          <strong>Pedido {pedido.id}:</strong> {pedido.items.map((i) => `${i.cantidad} ${i.nombre}`).join(', ')}
        </p>
        <p>
          {pesos(pedido.total)}
          {pedido.nota ? `. Nota: ${pedido.nota}` : ''}
        </p>
      </div>
      <span className="acciones">
        <span className={`estado estado--${pedido.estado}`}>{TEXTO_PEDIDO[pedido.estado]}</span>
        {pedido.estado === 'pendiente' && (
          <button type="button" className="boton boton--peligro boton--chico" onClick={() => onCancelar(pedido)}>
            Cancelar pedido
          </button>
        )}
      </span>
    </li>
  );
}

function Reserva({ reserva, resumen, pedidos, onPagar, onCancelar, onPedir, onCancelarPedido }) {
  const activa = ACTIVAS.includes(reserva.estado);
  const saldo = resumen ? resumen.saldo : null;
  const ahora = ahoraLocal();
  // Los pedidos se hacen el día de la reserva, antes de que termine
  const puedePedir = reserva.estado === 'confirmada' && reserva.fecha === hoyLocal() && ahora.minutos < aMinutos(reserva.hora_fin);
  const datos = { id: reserva.id, cancha: reserva.cancha, fecha: reserva.fecha, hora_inicio: reserva.hora_inicio, hora_fin: reserva.hora_fin, negocio: NOMBRE_NEGOCIO };

  return (
    <li className={`reserva reserva--${reserva.estado}`}>
      <p className="reserva__hora">
        {reserva.hora_inicio}
        <small>hasta {reserva.hora_fin}</small>
      </p>

      <div>
        <h3>{reserva.cancha}</h3>
        <p className="reserva__fecha">{fechaLarga(reserva.fecha)}</p>
        <EstadoReserva estado={reserva.estado} />
        <dl className="datos datos--fila">
          <div>
            <dt>Valor</dt>
            <dd>{pesos(reserva.valor_total)}</dd>
          </div>
          {resumen && (
            <>
              <div>
                <dt>Pagado</dt>
                <dd>{pesos(resumen.pagado)}</dd>
              </div>
              <div>
                <dt>Saldo</dt>
                <dd>{pesos(resumen.saldo)}</dd>
              </div>
            </>
          )}
        </dl>
        {reserva.estado === 'pendiente' && <p className="nota">Si no pagas el abono a tiempo, la hora se libera sola para otros jugadores.</p>}
      </div>

      <div className="reserva__acciones">
        {activa && saldo !== 0 && (
          <button type="button" className="boton boton--primario" onClick={() => onPagar(reserva)}>
            {reserva.estado === 'pendiente' ? 'Pagar para confirmar' : 'Pagar el saldo'}
          </button>
        )}
        {puedePedir && (
          <button type="button" className="boton boton--secundario" onClick={() => onPedir(reserva)}>
            Pedir productos
          </button>
        )}
        {activa && (
          <button type="button" className="boton boton--peligro" onClick={() => onCancelar(reserva)}>
            Cancelar reserva
          </button>
        )}
      </div>

      {(reserva.estado === 'confirmada' || pedidos.length > 0) && (
        <div className="reserva__extra">
          {reserva.estado === 'confirmada' && (
            <>
              <div className="acciones">
                <a className="boton boton--secundario boton--chico" href={urlWhatsApp({ ...datos, negocio: NOMBRE_NEGOCIO })} target="_blank" rel="noopener noreferrer">
                  Invitar al equipo por WhatsApp
                </a>
              </div>
              {reserva.codigo_qr && (
                <details className="reserva__qr">
                  <summary>Mostrar mi código QR</summary>
                  <div className="qr">
                    <QRCodeSVG value={reserva.codigo_qr} size={176} marginSize={2} title={`Código QR de la reserva ${reserva.id}`} />
                    <p className="nota">Muéstraselo al encargado al llegar a la cancha. Solo sirve el día de tu reserva.</p>
                  </div>
                </details>
              )}
            </>
          )}
          {pedidos.length > 0 && (
            <ul className="pedidos-reserva" aria-label="Pedidos de esta reserva">
              {pedidos.map((p) => (
                <Pedido key={p.id} pedido={p} onCancelar={onCancelarPedido} />
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

export default function MisReservas() {
  const ubicacion = useLocation();
  const [reservas, setReservas] = useState(null);
  const [resumenes, setResumenes] = useState({});
  const [pedidos, setPedidos] = useState([]);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [aPagar, setAPagar] = useState(null);
  const [aPedir, setAPedir] = useState(null);
  const [aCancelar, setACancelar] = useState(null);
  const [pedidoACancelar, setPedidoACancelar] = useState(null);
  const [cancelando, setCancelando] = useState(false);
  const [errorCancelar, setErrorCancelar] = useState('');
  const abrioPago = useRef(false);

  const cargar = useCallback(async () => {
    try {
      const [lista, susPedidos] = await Promise.all([api.get('/reservas/mias'), api.get('/pedidos/mios').catch(() => [])]);
      setReservas(lista);
      setPedidos(susPedidos);
      const pares = await Promise.all(
        lista
          .filter((r) => ACTIVAS.includes(r.estado))
          .map((r) =>
            api
              .get(`/pagos/reserva/${r.id}`)
              .then((d) => [r.id, d.reserva])
              .catch(() => [r.id, null])
          )
      );
      setResumenes(Object.fromEntries(pares));
      return lista;
    } catch (e) {
      setError(e.message);
      return [];
    }
  }, []);

  useEffect(() => {
    cargar().then((lista) => {
      // Si vienes de reservar, el pago se abre solo
      const id = ubicacion.state?.pagar;
      if (id && !abrioPago.current) {
        abrioPago.current = true;
        const reserva = lista.find((r) => r.id === id);
        if (reserva) setAPagar(reserva);
      }
    });
  }, [cargar, ubicacion.state]);

  const confirmarCancelacion = async () => {
    setCancelando(true);
    setErrorCancelar('');
    try {
      if (aCancelar) {
        await api.patch(`/reservas/${aCancelar.id}/cancelar`);
        setMensaje(`Cancelaste la reserva del ${fechaLarga(aCancelar.fecha)}.`);
        setACancelar(null);
      } else {
        await api.patch(`/pedidos/${pedidoACancelar.id}/cancelar`);
        setMensaje(`Cancelaste el pedido ${pedidoACancelar.id}.`);
        setPedidoACancelar(null);
      }
      await cargar();
    } catch (e) {
      setErrorCancelar(e.message);
    } finally {
      setCancelando(false);
    }
  };

  if (!reservas && !error) {
    return (
      <div className="contenido--ancho">
        <Cargando texto="Cargando tus reservas" />
      </div>
    );
  }

  const hoy = hoyLocal();
  const proximas = (reservas || []).filter((r) => ACTIVAS.includes(r.estado) && r.fecha >= hoy);
  const anteriores = (reservas || []).filter((r) => !(ACTIVAS.includes(r.estado) && r.fecha >= hoy));
  const mostrar = (lista) => (
    <ul className="reservas">
      {lista.map((r) => (
        <Reserva
          key={r.id}
          reserva={r}
          resumen={resumenes[r.id]}
          pedidos={pedidos.filter((p) => p.reserva_id === r.id)}
          onPagar={setAPagar}
          onPedir={setAPedir}
          onCancelar={(x) => {
            setErrorCancelar('');
            setACancelar(x);
          }}
          onCancelarPedido={(p) => {
            setErrorCancelar('');
            setPedidoACancelar(p);
          }}
        />
      ))}
    </ul>
  );

  return (
    <div className="contenido--ancho">
      <h1>Mis reservas</h1>
      <Aviso tipo="error">{error}</Aviso>
      <Aviso tipo="exito">{mensaje}</Aviso>

      {reservas && reservas.length === 0 && (
        <p className="vacio">
          Todavía no tienes reservas. <Link to="/">Mira qué canchas están libres.</Link>
        </p>
      )}

      {proximas.length > 0 && (
        <section aria-labelledby="titulo-proximas">
          <h2 id="titulo-proximas">Próximas</h2>
          {mostrar(proximas)}
        </section>
      )}
      {anteriores.length > 0 && (
        <section aria-labelledby="titulo-anteriores">
          <h2 id="titulo-anteriores">Anteriores y canceladas</h2>
          {mostrar(anteriores)}
        </section>
      )}

      {aPagar && <PagoModal reserva={aPagar} onCerrar={() => setAPagar(null)} onActualizado={cargar} />}
      {aPedir && <PedirModal reserva={aPedir} onCerrar={() => setAPedir(null)} onActualizado={cargar} />}

      {aCancelar && (
        <Modal titulo="¿Cancelar esta reserva?" onCerrar={() => setACancelar(null)}>
          <p className="modal__detalle">
            {aCancelar.cancha}, {fechaLarga(aCancelar.fecha)}, de {aCancelar.hora_inicio} a {aCancelar.hora_fin}
          </p>
          <p>
            Solo puedes cancelar con más de 24 horas de anticipación. Si ya pagaste, el reembolso lo gestiona
            administración.
          </p>
          <Aviso tipo="error">{errorCancelar}</Aviso>
          <div className="acciones">
            <button type="button" className="boton boton--peligro" onClick={confirmarCancelacion} disabled={cancelando}>
              {cancelando ? 'Cancelando' : 'Sí, cancelar la reserva'}
            </button>
            <button type="button" className="boton boton--secundario" onClick={() => setACancelar(null)}>
              No, mantenerla
            </button>
          </div>
        </Modal>
      )}

      {pedidoACancelar && (
        <Modal titulo="¿Cancelar este pedido?" onCerrar={() => setPedidoACancelar(null)}>
          <p className="modal__detalle">
            Pedido {pedidoACancelar.id}: {pedidoACancelar.items.map((i) => `${i.cantidad} ${i.nombre}`).join(', ')}
          </p>
          <Aviso tipo="error">{errorCancelar}</Aviso>
          <div className="acciones">
            <button type="button" className="boton boton--peligro" onClick={confirmarCancelacion} disabled={cancelando}>
              {cancelando ? 'Cancelando' : 'Sí, cancelar el pedido'}
            </button>
            <button type="button" className="boton boton--secundario" onClick={() => setPedidoACancelar(null)}>
              No, mantenerlo
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
