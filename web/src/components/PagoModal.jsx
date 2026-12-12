import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { ABONO_MINIMO } from '../config.js';
import { pesos } from '../lib/dinero.js';
import { fechaLarga } from '../lib/fechas.js';
import { navegador, urlCheckoutWompi } from '../lib/wompi.js';
import Aviso from './Aviso.jsx';
import Cargando from './Cargando.jsx';
import Modal from './Modal.jsx';

const METODOS = [
  { id: 'tarjeta', texto: 'Tarjeta de crédito o débito' },
  { id: 'pse', texto: 'PSE, desde tu cuenta bancaria' },
  { id: 'nequi', texto: 'Nequi' },
];

export default function PagoModal({ reserva, onCerrar, onActualizado }) {
  const [resumen, setResumen] = useState(null);
  const [metodo, setMetodo] = useState('tarjeta');
  const [opcion, setOpcion] = useState('total');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [pagoSinPasarela, setPagoSinPasarela] = useState(null); // pago creado cuando Wompi no está configurado

  useEffect(() => {
    api
      .get(`/pagos/reserva/${reserva.id}`)
      .then((datos) => setResumen(datos.reserva))
      .catch((e) => setError(e.message));
  }, [reserva.id]);

  const saldo = resumen ? resumen.saldo : 0;
  const minimo = resumen && resumen.estado === 'pendiente' ? Math.max(0, Math.ceil(resumen.valor_total * ABONO_MINIMO) - resumen.pagado) : 0;
  const hayAbono = minimo > 0 && minimo < saldo;
  const valor = opcion === 'abono' && hayAbono ? minimo : saldo;

  const pagar = async (evento) => {
    evento.preventDefault();
    setEnviando(true);
    setError('');
    try {
      const respuesta = await api.post('/pagos', { reserva_id: reserva.id, metodo, valor });
      if (respuesta.wompi) {
        navegador.ir(urlCheckoutWompi(respuesta.wompi, `${window.location.origin}/pago/resultado/${reserva.id}`));
        return;
      }
      setPagoSinPasarela(respuesta.pago);
    } catch (e) {
      setError(e.message);
    } finally {
      setEnviando(false);
    }
  };

  const simular = async () => {
    setEnviando(true);
    setError('');
    try {
      await api.post(`/pagos/${pagoSinPasarela.id}/simular`);
      await onActualizado();
      onCerrar();
    } catch (e) {
      setError(e.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal titulo="Pagar tu reserva" onCerrar={onCerrar}>
      <p className="modal__detalle">
        {reserva.cancha}, {fechaLarga(reserva.fecha)}, de {reserva.hora_inicio} a {reserva.hora_fin}
      </p>

      {!resumen && !error && <Cargando texto="Consultando tu saldo" />}
      <Aviso tipo="error">{error}</Aviso>

      {resumen && !pagoSinPasarela && (
        <form onSubmit={pagar} className="formulario">
          <dl className="datos">
            <div>
              <dt>Valor de la reserva</dt>
              <dd>{pesos(resumen.valor_total)}</dd>
            </div>
            <div>
              <dt>Ya pagaste</dt>
              <dd>{pesos(resumen.pagado)}</dd>
            </div>
            <div>
              <dt>Saldo</dt>
              <dd className="datos__fuerte">{pesos(saldo)}</dd>
            </div>
          </dl>

          {saldo <= 0 ? (
            <Aviso tipo="exito">Esta reserva ya está pagada por completo.</Aviso>
          ) : (
            <>
              <fieldset>
                <legend>¿Cuánto quieres pagar ahora?</legend>
                <label className="opcion">
                  <input type="radio" name="monto" checked={opcion === 'total' || !hayAbono} onChange={() => setOpcion('total')} />
                  <span>El saldo completo, {pesos(saldo)}</span>
                </label>
                {hayAbono && (
                  <label className="opcion">
                    <input type="radio" name="monto" checked={opcion === 'abono'} onChange={() => setOpcion('abono')} />
                    <span>
                      Solo el abono mínimo, {pesos(minimo)}. Con él tu reserva queda confirmada y el resto lo pagas en la cancha.
                    </span>
                  </label>
                )}
              </fieldset>

              <fieldset>
                <legend>Medio de pago</legend>
                {METODOS.map((m) => (
                  <label className="opcion" key={m.id}>
                    <input type="radio" name="metodo" checked={metodo === m.id} onChange={() => setMetodo(m.id)} />
                    <span>{m.texto}</span>
                  </label>
                ))}
              </fieldset>

              <div className="acciones">
                <button type="submit" className="boton boton--primario" disabled={enviando}>
                  {enviando ? 'Un momento' : `Pagar ${pesos(valor)}`}
                </button>
                <button type="button" className="boton boton--secundario" onClick={onCerrar}>
                  Ahora no
                </button>
              </div>
              <p className="nota">Pagarás en la página segura de Wompi. Al terminar volverás a esta aplicación.</p>
            </>
          )}
        </form>
      )}

      {pagoSinPasarela && (
        <div className="formulario">
          <Aviso tipo="info">
            El pago en línea todavía no está activado en este sistema (faltan las llaves de Wompi en la API). Tu pago de{' '}
            {pesos(pagoSinPasarela.valor)} quedó registrado como pendiente.
          </Aviso>
          <div className="acciones">
            {import.meta.env.DEV && (
              <button type="button" className="boton boton--primario" onClick={simular} disabled={enviando}>
                Simular que el pago fue aprobado
              </button>
            )}
            <button
              type="button"
              className="boton boton--secundario"
              onClick={async () => {
                await onActualizado();
                onCerrar();
              }}
            >
              Cerrar
            </button>
          </div>
          {import.meta.env.DEV && <p className="nota">La simulación solo existe mientras desarrollas; no aparece en la versión final.</p>}
        </div>
      )}
    </Modal>
  );
}
