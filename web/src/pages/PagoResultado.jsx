import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import Aviso from '../components/Aviso.jsx';
import Cargando from '../components/Cargando.jsx';
import { pesos } from '../lib/dinero.js';

const INTERVALO_MS = 4000;
const INTENTOS_MAX = 15;

// Página a la que vuelve Wompi. El resultado real lo confirma la API cuando Wompi le avisa,
// así que aquí se consulta la reserva cada pocos segundos hasta ver el resultado.
export default function PagoResultado() {
  const { reservaId } = useParams();
  const [params] = useSearchParams();
  const transaccion = params.get('id'); // Wompi agrega el id de la transacción
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [cuenta, setCuenta] = useState(0);
  const [simulando, setSimulando] = useState(false);
  const temporizador = useRef(null);

  const consultar = async () => {
    try {
      const respuesta = await api.get(`/pagos/reserva/${reservaId}`);
      setDatos(respuesta);
      setError('');
      return respuesta;
    } catch (e) {
      setError(e.message);
      return null;
    }
  };

  useEffect(() => {
    let vivo = true;
    let intentos = 0;
    const ciclo = async () => {
      const respuesta = await consultar();
      intentos += 1;
      if (!vivo) return;
      setCuenta(intentos);
      const hayPendiente = respuesta?.pagos.some((p) => p.estado === 'pendiente');
      if (respuesta && hayPendiente && intentos < INTENTOS_MAX) {
        temporizador.current = setTimeout(ciclo, INTERVALO_MS);
      }
    };
    ciclo();
    return () => {
      vivo = false;
      clearTimeout(temporizador.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reservaId]);

  if (!datos && !error) {
    return (
      <div className="contenido--ancho">
        <Cargando texto="Consultando tu pago" />
      </div>
    );
  }

  const pagos = datos?.pagos || [];
  const ultimo = pagos[pagos.length - 1];
  const pendiente = pagos.find((p) => p.estado === 'pendiente');
  const confirmada = datos?.reserva.estado === 'confirmada';

  const simular = async () => {
    setSimulando(true);
    try {
      await api.post(`/pagos/${pendiente.id}/simular`);
      await consultar();
    } catch (e) {
      setError(e.message);
    } finally {
      setSimulando(false);
    }
  };

  return (
    <div className="contenido--ancho">
    <section className="formulario-pagina">
      <h1>Resultado de tu pago</h1>
      <Aviso tipo="error">{error}</Aviso>

      {datos && confirmada && (
        <>
          <Aviso tipo="exito">Recibimos tu pago y tu reserva está confirmada.</Aviso>
          <p>
            Ya pagaste {pesos(datos.reserva.pagado)} de {pesos(datos.reserva.valor_total)}.
          </p>
          <p>
            <Link className="boton boton--primario" to="/mis-reservas">
              Ver mi código QR
            </Link>
          </p>
        </>
      )}

      {datos && !confirmada && pendiente && (
        <>
          <Aviso tipo="info">
            Estamos esperando la confirmación de tu banco. Puede tardar unos minutos; esta página se actualiza sola
            {cuenta >= INTENTOS_MAX ? ', pero ya dejó de consultar. Revisa más tarde en Mis reservas' : ''}.
          </Aviso>
          {import.meta.env.DEV && (
            <p>
              <button type="button" className="boton boton--secundario" onClick={simular} disabled={simulando}>
                Simular que el pago fue aprobado
              </button>
            </p>
          )}
        </>
      )}

      {datos && !confirmada && !pendiente && ultimo?.estado === 'rechazado' && (
        <Aviso tipo="error">El pago fue rechazado. Puedes intentarlo de nuevo con otro medio desde Mis reservas.</Aviso>
      )}

      {datos && !confirmada && !pendiente && ultimo?.estado === 'aprobado' && (
        <Aviso tipo="info">
          Tu pago fue aprobado pero el abono todavía no alcanza para confirmar la reserva. Completa el pago desde Mis
          reservas.
        </Aviso>
      )}

      {transaccion && <p className="nota">Referencia de la transacción en Wompi: {transaccion}</p>}
      <p>
        <Link to="/mis-reservas">Ir a mis reservas</Link>
      </p>
    </section>
    </div>
  );
}
