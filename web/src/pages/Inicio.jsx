import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import Aviso from '../components/Aviso.jsx';
import Cargando from '../components/Cargando.jsx';
import MiniCancha from '../components/MiniCancha.jsx';
import Pizarra, { LeyendaPizarra } from '../components/Pizarra.jsx';
import { pesos } from '../lib/dinero.js';
import { ahoraLocal, fechaLarga, hoyLocal, sumarDias } from '../lib/fechas.js';
import { generarFranjas, precioDesde, TIPOS } from '../lib/horarios.js';

export default function Inicio() {
  const [params, setParams] = useSearchParams();
  const hoy = hoyLocal();
  const pedida = params.get('fecha');
  const fecha = pedida && /^\d{4}-\d{2}-\d{2}$/.test(pedida) && pedida >= hoy ? pedida : hoy;
  const tipo = params.get('tipo') || '';

  const [canchas, setCanchas] = useState(null);
  const [tarifas, setTarifas] = useState({});
  const [ocupadas, setOcupadas] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let vivo = true;
    api
      .get('/canchas')
      .then(async (lista) => {
        const filas = await Promise.all(lista.map((c) => api.get(`/canchas/${c.id}/tarifas`)));
        if (!vivo) return;
        setTarifas(Object.fromEntries(lista.map((c, i) => [c.id, filas[i]])));
        setCanchas(lista);
      })
      .catch((e) => vivo && setError(e.message));
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    if (!canchas) return undefined;
    let vivo = true;
    setOcupadas(null);
    Promise.all(canchas.map((c) => api.get(`/canchas/${c.id}/disponibilidad?fecha=${fecha}`)))
      .then((respuestas) => {
        if (vivo) setOcupadas(Object.fromEntries(canchas.map((c, i) => [c.id, respuestas[i].ocupadas])));
      })
      .catch((e) => vivo && setError(e.message));
    return () => {
      vivo = false;
    };
  }, [canchas, fecha]);

  const tiposPresentes = useMemo(() => (canchas ? [...new Set(canchas.map((c) => c.tipo))].sort() : []), [canchas]);
  const visibles = useMemo(() => (canchas || []).filter((c) => !tipo || c.tipo === tipo), [canchas, tipo]);

  // Una fila por cancha con horas ese día; las canchas sin horarios no ensucian la pizarra
  const filas = useMemo(() => {
    if (!ocupadas) return [];
    const ahora = ahoraLocal();
    return visibles
      .map((c) => ({
        id: c.id,
        nombre: c.nombre,
        franjas: generarFranjas(tarifas[c.id] || [], fecha, ocupadas[c.id] || [], ahora),
      }))
      .filter((f) => f.franjas.length > 0);
  }, [visibles, tarifas, ocupadas, fecha]);

  const libres = filas.reduce((suma, f) => suma + f.franjas.filter((x) => x.estado === 'libre').length, 0);
  const precios = visibles.map((c) => precioDesde(tarifas[c.id] || [])).filter((p) => p !== null);
  const desde = precios.length ? Math.min(...precios) : null;

  const cambiar = (cambios) => {
    const siguiente = new URLSearchParams(params);
    for (const [clave, valor] of Object.entries(cambios)) {
      if (!valor || (clave === 'fecha' && valor === hoy)) siguiente.delete(clave);
      else siguiente.set(clave, valor);
    }
    setParams(siguiente);
  };

  return (
    <>
      <section className="hero">
        <div className="hero__interior">
          <div>
            <h1>Reserva tu cancha</h1>
            <p className="hero__texto">
              Mira qué horas están libres, paga el abono y juega. Si quieres, pide lo que necesites para tu partido.
            </p>
            <div className="hero__controles">
              <div className="selector-dia">
                <label htmlFor="dia">Día</label>
                <input id="dia" type="date" min={hoy} value={fecha} onChange={(e) => e.target.value && cambiar({ fecha: e.target.value })} />
                <button type="button" className="boton boton--secundario boton--chico" onClick={() => cambiar({ fecha: hoy })} aria-pressed={fecha === hoy}>
                  Hoy
                </button>
                <button
                  type="button"
                  className="boton boton--secundario boton--chico"
                  onClick={() => cambiar({ fecha: sumarDias(hoy, 1) })}
                  aria-pressed={fecha === sumarDias(hoy, 1)}
                >
                  Mañana
                </button>
              </div>
              {tiposPresentes.length > 1 && (
                <div className="chips" role="group" aria-label="Tipo de cancha">
                  <button type="button" className="chip chip--hero" aria-pressed={!tipo} onClick={() => cambiar({ tipo: '' })}>
                    Todas
                  </button>
                  {tiposPresentes.map((t) => (
                    <button key={t} type="button" className="chip chip--hero" aria-pressed={tipo === t} onClick={() => cambiar({ tipo: t })}>
                      {TIPOS[t] || t}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="marcador" role="group" aria-label="Resumen del día">
            <p className="marcador__dia">{fecha === hoy ? 'Hoy' : fechaLarga(fecha)}</p>
            <dl>
              <div>
                <dt>Horas libres</dt>
                <dd>{ocupadas ? libres : '–'}</dd>
              </div>
              <div>
                <dt>Canchas</dt>
                <dd>{ocupadas ? filas.length : '–'}</dd>
              </div>
              <div>
                <dt>Desde</dt>
                <dd>{desde === null ? '–' : pesos(desde).replace('$ ', '$')}</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      <div className="panel-pizarra">
        <div className="panel-pizarra__caja">
          <div className="panel-pizarra__cabeza">
            <h2>La pizarra del día</h2>
            <p>Toca una hora libre para empezar tu reserva.</p>
          </div>
          <Aviso tipo="error">{error}</Aviso>
          {!canchas && !error && <Cargando texto="Buscando canchas" />}
          {canchas && canchas.length === 0 && (
            <p className="vacio">Todavía no hay canchas publicadas. Vuelve pronto o llama al complejo para reservar.</p>
          )}
          {canchas && canchas.length > 0 && !ocupadas && !error && <Cargando texto="Revisando las horas" />}
          {ocupadas && (
            <>
              <Pizarra filas={filas} enlaceDe={(fila, franja) => `/canchas/${fila.id}?fecha=${fecha}&hora=${franja.inicio}`} />
              <LeyendaPizarra />
            </>
          )}
        </div>
      </div>

      {canchas && canchas.length > 0 && (
        <section className="seccion" aria-labelledby="titulo-canchas">
          <div className="seccion__cabeza">
            <h2 id="titulo-canchas">Elige tu cancha</h2>
            <p>Las próximas horas libres de cada una, para el día que elegiste.</p>
          </div>
          <ul className="tarjetas">
            {visibles.map((c) => {
              const desdeCancha = precioDesde(tarifas[c.id] || []);
              const fila = filas.find((f) => f.id === c.id);
              const proximas = fila ? fila.franjas.filter((f) => f.estado === 'libre').slice(0, 4) : [];
              return (
                <li key={c.id}>
                  <article className="tarjeta-cancha">
                    <div className="tarjeta-cancha__campo">
                      <MiniCancha tipo={c.tipo} />
                    </div>
                    <div className="tarjeta-cancha__cuerpo">
                      <h3>
                        {c.nombre}
                        <span className="etiqueta">{TIPOS[c.tipo] || c.tipo}</span>
                      </h3>
                      {c.descripcion && <p className="tarjeta-cancha__sub">{c.descripcion}</p>}
                      <p className="precio">{desdeCancha === null ? 'Sin tarifas aún' : `Desde ${pesos(desdeCancha)} la hora`}</p>
                      {ocupadas && desdeCancha !== null && (
                        <>
                          <p className="tarjeta-cancha__sub">{proximas.length ? 'Próximas horas libres' : 'No quedan horas libres este día'}</p>
                          {proximas.length > 0 && (
                            <div className="chips">
                              {proximas.map((f) => (
                                <Link key={f.inicio} className="chip chip--hora" to={`/canchas/${c.id}?fecha=${fecha}&hora=${f.inicio}`} aria-label={`${c.nombre}, reservar a las ${f.inicio}`}>
                                  {f.inicio}
                                </Link>
                              ))}
                            </div>
                          )}
                        </>
                      )}
                      <Link className="boton boton--secundario" to={`/canchas/${c.id}?fecha=${fecha}`}>
                        Ver horarios y reservar
                      </Link>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="seccion" aria-labelledby="titulo-pasos">
        <div className="seccion__cabeza">
          <h2 id="titulo-pasos">Así de fácil</h2>
        </div>
        <ol className="pasos">
          <li>
            <span className="pasos__numero" aria-hidden="true">
              1
            </span>
            <div>
              <h3>Elige tu hora</h3>
              <p>Toca una casilla blanca en la pizarra. El precio se ve antes de reservar.</p>
            </div>
          </li>
          <li>
            <span className="pasos__numero" aria-hidden="true">
              2
            </span>
            <div>
              <h3>Paga el abono</h3>
              <p>Con tarjeta, PSE o Nequi. Con el abono mínimo tu reserva queda confirmada.</p>
            </div>
          </li>
          <li>
            <span className="pasos__numero" aria-hidden="true">
              3
            </span>
            <div>
              <h3>Juega</h3>
              <p>Muestra tu código QR al llegar y pide lo que necesites desde tu reserva.</p>
            </div>
          </li>
        </ol>
      </section>

      <section className="seccion" aria-label="Tienda">
        <aside className="banner">
          <div>
            <h2>¿Sed después del partido?</h2>
            <p>Pide lo que necesites desde tu reserva y te lo llevan a la cancha.</p>
          </div>
          <Link className="boton boton--secundario" to="/tienda">
            Ver la tienda
          </Link>
        </aside>
      </section>
    </>
  );
}
