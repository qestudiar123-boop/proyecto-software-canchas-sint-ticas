import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import Aviso from '../components/Aviso.jsx';
import Cargando from '../components/Cargando.jsx';
import Pizarra, { LeyendaPizarra } from '../components/Pizarra.jsx';
import { pesos } from '../lib/dinero.js';
import { ahoraLocal, fechaLarga, hoyLocal, NOMBRES_DIA } from '../lib/fechas.js';
import { armarReserva, generarFranjas, horasMaximas, TIPOS } from '../lib/horarios.js';

function PreciosPorDia({ tarifas }) {
  const dias = [1, 2, 3, 4, 5, 6, 7].map((d) => ({ dia: d, bandas: tarifas.filter((t) => t.dia_semana === d) }));
  return (
    <details className="precios">
      <summary>Ver los precios por hora de toda la semana</summary>
      <table>
        <tbody>
          {dias.map(({ dia, bandas }) => (
            <tr key={dia}>
              <th scope="row">{NOMBRES_DIA[dia]}</th>
              <td>
                {bandas.length === 0
                  ? 'Sin horario'
                  : bandas.map((b) => (
                      <span className="precios__banda" key={b.id}>
                        De {b.hora_inicio} a {b.hora_fin}: {pesos(b.valor)}
                      </span>
                    ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

export default function CanchaDetalle() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const ubicacion = useLocation();
  const navegar = useNavigate();
  const { usuario } = useAuth();

  const hoy = hoyLocal();
  const pedida = params.get('fecha');
  const fecha = pedida && /^\d{4}-\d{2}-\d{2}$/.test(pedida) && pedida >= hoy ? pedida : hoy;
  const horaPedida = params.get('hora');

  const [cancha, setCancha] = useState(null);
  const [tarifas, setTarifas] = useState(null);
  const [ocupadas, setOcupadas] = useState(null);
  const [errorCarga, setErrorCarga] = useState('');
  const [seleccion, setSeleccion] = useState(null); // { indice, horas }
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const preseleccionado = useRef(false);

  useEffect(() => {
    let vivo = true;
    setCancha(null);
    setTarifas(null);
    Promise.all([api.get('/canchas'), api.get(`/canchas/${id}/tarifas`)])
      .then(([lista, t]) => {
        if (!vivo) return;
        const encontrada = lista.find((c) => String(c.id) === id);
        if (!encontrada) setErrorCarga('No encontramos esa cancha. Puede que ya no esté disponible.');
        else {
          setCancha(encontrada);
          setTarifas(t);
        }
      })
      .catch((e) => vivo && setErrorCarga(e.message));
    return () => {
      vivo = false;
    };
  }, [id]);

  const cargarOcupadas = useCallback(
    () =>
      api
        .get(`/canchas/${id}/disponibilidad?fecha=${fecha}`)
        .then((r) => setOcupadas(r.ocupadas))
        .catch((e) => setErrorCarga(e.message)),
    [id, fecha]
  );

  useEffect(() => {
    setOcupadas(null);
    setSeleccion(null);
    cargarOcupadas();
  }, [cargarOcupadas]);

  const franjas = useMemo(
    () => (tarifas && ocupadas ? generarFranjas(tarifas, fecha, ocupadas, ahoraLocal()) : []),
    [tarifas, ocupadas, fecha]
  );

  // Si llegaste desde la pizarra de inicio, la hora que tocaste ya queda elegida
  useEffect(() => {
    if (preseleccionado.current || !horaPedida || franjas.length === 0) return;
    preseleccionado.current = true;
    const indice = franjas.findIndex((f) => f.inicio === horaPedida && f.estado === 'libre');
    if (indice >= 0) setSeleccion({ indice, horas: 1 });
  }, [franjas, horaPedida]);

  const horasMax = seleccion ? horasMaximas(franjas, seleccion.indice) : 0;
  const horas = seleccion ? Math.min(seleccion.horas, horasMax) : 0;
  const reserva = seleccion && horasMax > 0 ? armarReserva(franjas, seleccion.indice, horas) : null;

  const elegir = (fila, franja, indice) => {
    setError('');
    setSeleccion((anterior) => (anterior && anterior.indice === indice ? null : { indice, horas: 1 }));
  };

  const cambiarFecha = (nueva) => {
    if (nueva) setParams({ fecha: nueva });
  };

  const reservar = async () => {
    if (!usuario) {
      navegar('/entrar', { state: { desde: { pathname: ubicacion.pathname, search: ubicacion.search } } });
      return;
    }
    setEnviando(true);
    setError('');
    try {
      const respuesta = await api.post('/reservas', {
        cancha_id: Number(id),
        fecha,
        hora_inicio: reserva.hora_inicio,
        hora_fin: reserva.hora_fin,
      });
      navegar('/mis-reservas', { state: { pagar: respuesta.reserva.id } });
    } catch (e) {
      setError(e.message);
      if (e.estado === 409) {
        setSeleccion(null);
        cargarOcupadas();
      }
    } finally {
      setEnviando(false);
    }
  };

  if (errorCarga) {
    return (
      <div className="contenido--ancho">
        <Aviso tipo="error">{errorCarga}</Aviso>
        <p>
          <Link to="/">Volver a las canchas</Link>
        </p>
      </div>
    );
  }
  if (!cancha || !tarifas) {
    return (
      <div className="contenido--ancho">
        <Cargando texto="Cargando la cancha" />
      </div>
    );
  }

  const filas = [{ id: cancha.id, nombre: cancha.nombre, franjas }];

  return (
    <>
      <section className="banda">
        <div className="banda__interior">
          <p className="migas">
            <Link to="/">Canchas</Link> / {cancha.nombre}
          </p>
          <h1>{cancha.nombre}</h1>
          <p>
            {TIPOS[cancha.tipo] || cancha.tipo}
            {cancha.descripcion ? `. ${cancha.descripcion}` : ''}
          </p>
        </div>
      </section>

      <div className="sobre-banda">
      <div className="detalle">
        <div className="caja">
          <div className="selector-dia">
            <label htmlFor="dia">Día</label>
            <input id="dia" type="date" min={hoy} value={fecha} onChange={(e) => cambiarFecha(e.target.value)} />
          </div>
          <h2 className="titulo-dia">{fechaLarga(fecha)}</h2>

          {!ocupadas ? (
            <Cargando texto="Revisando las horas" />
          ) : tarifas.length === 0 ? (
            <Aviso tipo="info">Esta cancha todavía no tiene precios publicados, así que no se puede reservar.</Aviso>
          ) : (
            <>
              <Pizarra
                filas={filas}
                alElegir={elegir}
                seleccion={reserva ? { filaId: cancha.id, desde: reserva.hora_inicio, hasta: reserva.hora_fin } : null}
                etiqueta={`Horas de ${cancha.nombre}`}
              />
              <LeyendaPizarra />
              {franjas.length > 0 && franjas.every((f) => f.estado !== 'libre') && (
                <Aviso tipo="info">No quedan horas libres este día. Prueba con otro día.</Aviso>
              )}
            </>
          )}
          <PreciosPorDia tarifas={tarifas} />
        </div>

        <aside className="resumen" aria-labelledby="titulo-resumen">
          <h2 id="titulo-resumen">Tu reserva</h2>
          {!reserva ? (
            <p>Elige una hora libre en la pizarra para ver el precio.</p>
          ) : (
            <>
              <p className="resumen__hora">
                {reserva.hora_inicio} a {reserva.hora_fin}
              </p>
              <p>
                {cancha.nombre}, {fechaLarga(fecha)}
              </p>
              {horasMax > 1 && (
                <div className="campo">
                  <label htmlFor="duracion">Duración</label>
                  <select
                    id="duracion"
                    value={horas}
                    onChange={(e) => setSeleccion({ indice: seleccion.indice, horas: Number(e.target.value) })}
                  >
                    {Array.from({ length: horasMax }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n === 1 ? '1 hora' : `${n} horas`}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <p className="resumen__total">{pesos(reserva.total)}</p>
              <p className="nota">
                {pesos(reserva.valorHora)} por hora. Para confirmarla debes pagar el abono mínimo.
              </p>
            </>
          )}
          <Aviso tipo="error">{error}</Aviso>
          <button type="button" className="boton boton--primario boton--ancho" disabled={!reserva || enviando} onClick={reservar}>
            {enviando ? 'Reservando' : usuario ? 'Reservar esta hora' : 'Entrar para reservar'}
          </button>
        </aside>
      </div>
      </div>
    </>
  );
}
